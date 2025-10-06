// SPDX-License-Identifier: MIT
pragma solidity 0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";

/**
 * @title Wolfstrt Optimized
 * @notice Modified version that only swaps swapThreshold amount to minimize price impact
 */
interface IUniV2Router {
    function swapExactTokensForTokensSupportingFeeOnTransferTokens(
        uint256 amountIn,
        uint256 amountOutMin,
        address[] calldata path,
        address to,
        uint256 deadline
    ) external;
}

contract WolfstrtOptimized is ERC20, Ownable {
    uint256 public constant TRADE_FEE       = 10;
    uint256 public constant FEE_DENOMINATOR = 100;

    uint256 public constant PERCENT_WOLFIES_BUYS   = 60;
    uint256 public constant PERCENT_TREASURY       = 20;
    uint256 public constant PERCENT_MOON_BUYBACK   = 10;
    uint256 public constant PERCENT_KRIS_BURN      = 10;

    address public immutable wolfiesBuys;
    address public immutable wolfiesTreasury;
    address public immutable moonBuyback;
    address public immutable krisBurn;

    address public constant WCRO = 0x5C7F8A570d578ED84E63fdFA7b1eE72dEae1AE23;
    IERC20 private constant WCRO_TOKEN = IERC20(WCRO);

    mapping(address => bool) public isMarketPair;
    mapping(address => bool) public isFeeless;
    bool public feelessLocked;

    address public router;
    uint256 public swapThreshold;
    bool public autoSwapEnabled = true;
    bool public swapAllAccumulated = true; // New: toggle between swap all vs swap threshold only
    bool public tradingEnabled;
    bool private _inSwap;

    event MarketPairSet(address indexed pair, bool enabled);
    event FeelessSet(address indexed account, bool enabled);
    event FeelessLocked();
    event RouterUpdated(address indexed router);
    event SwapThresholdUpdated(uint256 oldThreshold, uint256 newThreshold);
    event AutoSwapEnabledSet(bool enabled);
    event SwapAllAccumulatedSet(bool enabled);
    event TradingEnabled();
    event TaxSwappedToWCRO(uint256 tokensSwapped, uint256 wcroReceived);
    event WCRODistributed(
        uint256 toWolfiesBuys,
        uint256 toTreasury,
        uint256 toMoonBuyback,
        uint256 toKrisBurn
    );

    modifier swapping() {
        _inSwap = true;
        _;
        _inSwap = false;
    }

    constructor(
        address _wolfiesBuys,
        address _wolfiesTreasury,
        address _moonBuyback,
        address _krisBurn
    ) ERC20("TestToken", "Testtoken") Ownable(msg.sender) {
        require(
            _wolfiesBuys != address(0) &&
                _wolfiesTreasury != address(0) &&
                _moonBuyback != address(0) &&
                _krisBurn != address(0),
            "zero addr"
        );
        require(
            PERCENT_WOLFIES_BUYS +
                PERCENT_TREASURY +
                PERCENT_MOON_BUYBACK +
                PERCENT_KRIS_BURN == 100,
            "percent mismatch"
        );

        wolfiesBuys = _wolfiesBuys;
        wolfiesTreasury = _wolfiesTreasury;
        moonBuyback = _moonBuyback;
        krisBurn = _krisBurn;

        _mint(msg.sender, 1_000_000_000 * 10 ** decimals());
        isFeeless[msg.sender] = true;
        isFeeless[address(this)] = true;

        swapThreshold = 50_000 * 10 ** decimals();
    }

    // ---------- Admin ----------
    function setMarketPair(address pair, bool enabled) external onlyOwner {
        require(pair != address(0), "pair=0");
        isMarketPair[pair] = enabled;
        emit MarketPairSet(pair, enabled);
    }

    function setFeeless(address account, bool enabled) external onlyOwner {
        require(!feelessLocked, "locked");
        isFeeless[account] = enabled;
        emit FeelessSet(account, enabled);
    }

    function setFeelessBatch(address[] calldata accounts, bool enabled)
        external
        onlyOwner
    {
        require(!feelessLocked, "locked");
        for (uint256 i; i < accounts.length; i++) {
            isFeeless[accounts[i]] = enabled;
            emit FeelessSet(accounts[i], enabled);
        }
    }

    function lockFeeless() external onlyOwner {
        feelessLocked = true;
        emit FeelessLocked();
    }

    function setRouter(address _router) external onlyOwner {
        require(_router != address(0), "router=0");
        router = _router;
        isFeeless[_router] = true;
        emit RouterUpdated(_router);
    }

    function setSwapThreshold(uint256 newThreshold) external onlyOwner {
        uint256 old = swapThreshold;
        swapThreshold = newThreshold;
        emit SwapThresholdUpdated(old, newThreshold);
    }

    function setAutoSwapEnabled(bool enabled) external onlyOwner {
        autoSwapEnabled = enabled;
        emit AutoSwapEnabledSet(enabled);
    }

    /**
     * @notice Toggle between swapping all accumulated tokens vs only threshold amount
     * @param enabled If true, swaps all accumulated. If false, only swaps threshold amount.
     */
    function setSwapAllAccumulated(bool enabled) external onlyOwner {
        swapAllAccumulated = enabled;
        emit SwapAllAccumulatedSet(enabled);
    }

    /**
     * @notice Enable trading (can only be called once)
     */
    function enableTrading() external onlyOwner {
        require(!tradingEnabled, "already enabled");
        tradingEnabled = true;
        emit TradingEnabled();
    }

    function manualSwapAndDistribute() external onlyOwner {
        uint256 contractBalance = balanceOf(address(this));
        require(contractBalance > 0, "no tokens");
        _swapAndDistributeWCRO(contractBalance);
    }

    // ---------- Core fee logic ----------
    function _update(address from, address to, uint256 amount)
        internal
        override
    {
        bool trade = isMarketPair[from] || isMarketPair[to];

        // Check if trading is enabled (owner can always transfer for setup)
        if (trade && !tradingEnabled && from != owner() && to != owner()) {
            revert("trading not enabled");
        }

        if (
            amount == 0 ||
            !trade ||
            isFeeless[from] ||
            isFeeless[to] ||
            from == address(this) ||
            to == address(this) ||
            _inSwap
        ) {
            super._update(from, to, amount);
            return;
        }

        uint256 fee = (amount * TRADE_FEE) / FEE_DENOMINATOR;
        uint256 sendAmount = amount - fee;

        super._update(from, address(this), fee);
        super._update(from, to, sendAmount);

        if (
            autoSwapEnabled &&
            router != address(0) &&
            isMarketPair[to] &&
            !_inSwap
        ) {
            uint256 contractBalance = balanceOf(address(this));
            if (contractBalance >= swapThreshold) {
                // Choose swap amount based on setting
                uint256 amountToSwap = swapAllAccumulated
                    ? contractBalance
                    : swapThreshold;

                _swapAndDistributeWCRO(amountToSwap);
            }
        }
    }

    // ---------- Swap all accumulated tax to WCRO and distribute ----------
    function _swapAndDistributeWCRO(uint256 amountIn) private swapping {
        uint256 initialWCROBalance = WCRO_TOKEN.balanceOf(address(this));

        _approve(address(this), router, 0);
        _approve(address(this), router, amountIn);

        address[] memory path = new address[](2);
        path[0] = address(this);
        path[1] = WCRO;

        IUniV2Router(router)
            .swapExactTokensForTokensSupportingFeeOnTransferTokens(
                amountIn,
                0,
                path,
                address(this),
                block.timestamp
            );

        uint256 wcroReceived = WCRO_TOKEN.balanceOf(address(this)) - initialWCROBalance;

        if (wcroReceived > 0) {
            uint256 toWolfiesBuys = (wcroReceived * PERCENT_WOLFIES_BUYS) / 100;
            uint256 toTreasury = (wcroReceived * PERCENT_TREASURY) / 100;
            uint256 toMoonBuyback = (wcroReceived * PERCENT_MOON_BUYBACK) / 100;
            uint256 toKrisBurn = wcroReceived - toWolfiesBuys - toTreasury - toMoonBuyback;

            WCRO_TOKEN.transfer(wolfiesBuys, toWolfiesBuys);
            WCRO_TOKEN.transfer(wolfiesTreasury, toTreasury);
            WCRO_TOKEN.transfer(moonBuyback, toMoonBuyback);
            WCRO_TOKEN.transfer(krisBurn, toKrisBurn);

            emit TaxSwappedToWCRO(amountIn, wcroReceived);
            emit WCRODistributed(toWolfiesBuys, toTreasury, toMoonBuyback, toKrisBurn);
        }
    }

    // ---------- Safety ----------
    function rescueToken(address token, address to, uint256 amount)
        external
        onlyOwner
    {
        require(token != address(this), "no self");
        require(to != address(0), "to=0");

        if (token == WCRO) {
            WCRO_TOKEN.transfer(to, amount);
        } else {
            (bool ok, bytes memory data) = token.call(
                abi.encodeWithSignature("transfer(address,uint256)", to, amount)
            );
            require(
                ok && (data.length == 0 || abi.decode(data, (bool))),
                "rescue failed"
            );
        }
    }
}
