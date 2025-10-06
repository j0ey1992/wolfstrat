// SPDX-License-Identifier: MIT
pragma solidity 0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";

/**
 * @dev Mock VVS Router for testing
 * Simulates token swaps with a simple 1:1 ratio for testing purposes
 */
contract MockVVSRouter {
    address public immutable wcro;

    constructor(address _wcro) {
        wcro = _wcro;
    }

    function swapExactTokensForTokensSupportingFeeOnTransferTokens(
        uint256 amountIn,
        uint256 amountOutMin,
        address[] calldata path,
        address to,
        uint256 deadline
    ) external {
        require(path.length >= 2, "Invalid path");
        require(block.timestamp <= deadline, "Expired");

        // Transfer input tokens from sender
        IERC20(path[0]).transferFrom(msg.sender, address(this), amountIn);

        // Calculate output amount (simple 1:100 ratio for testing)
        // In real scenario, this would use liquidity pools
        uint256 amountOut = amountIn / 100; // Simulate 1 token = 0.01 WCRO

        // Transfer output tokens to recipient
        require(IERC20(path[path.length - 1]).transfer(to, amountOut), "Transfer failed");
    }

    function getAmountsOut(uint256 amountIn, address[] memory path)
        external
        pure
        returns (uint256[] memory amounts)
    {
        amounts = new uint256[](path.length);
        amounts[0] = amountIn;

        // Simple mock: return amountIn / 100 as output
        for (uint256 i = 1; i < path.length; i++) {
            amounts[i] = amounts[i - 1] / 100;
        }

        return amounts;
    }
}
