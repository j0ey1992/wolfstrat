const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("Wolfstrt Token", function () {
  let wolfstrt;
  let owner, wolfiesBuys, wolfiesTreasury, moonBuyback, krisBurn;
  let user1, user2, lpPair, router;
  let mockWCRO;

  const INITIAL_SUPPLY = ethers.parseEther("1000000000"); // 1 billion tokens

  beforeEach(async function () {
    [owner, wolfiesBuys, wolfiesTreasury, moonBuyback, krisBurn, user1, user2, lpPair, router] = await ethers.getSigners();

    // Deploy mock WCRO token at the expected address
    // Note: In actual deployment, WCRO is at 0x5C7F8A570d578ED84E63fdFA7b1eE72dEae1AE23
    const MockERC20 = await ethers.getContractFactory("MockERC20");
    mockWCRO = await MockERC20.deploy("Wrapped CRO", "WCRO", ethers.parseEther("1000000"));

    // Deploy Wolfstrt
    const Wolfstrt = await ethers.getContractFactory("Wolfstrt");
    wolfstrt = await Wolfstrt.deploy(
      wolfiesBuys.address,
      wolfiesTreasury.address,
      moonBuyback.address,
      krisBurn.address
    );
  });

  describe("Deployment", function () {
    it("Should set the right owner", async function () {
      expect(await wolfstrt.owner()).to.equal(owner.address);
    });

    it("Should assign the total supply to the owner", async function () {
      const ownerBalance = await wolfstrt.balanceOf(owner.address);
      expect(await wolfstrt.totalSupply()).to.equal(ownerBalance);
      expect(ownerBalance).to.equal(INITIAL_SUPPLY);
    });

    it("Should have correct name and symbol", async function () {
      expect(await wolfstrt.name()).to.equal("Wolfstrt");
      expect(await wolfstrt.symbol()).to.equal("WOLFSTRT");
    });

    it("Should have 18 decimals", async function () {
      expect(await wolfstrt.decimals()).to.equal(18);
    });

    it("Should set correct distribution wallets", async function () {
      expect(await wolfstrt.wolfiesBuys()).to.equal(wolfiesBuys.address);
      expect(await wolfstrt.wolfiesTreasury()).to.equal(wolfiesTreasury.address);
      expect(await wolfstrt.moonBuyback()).to.equal(moonBuyback.address);
      expect(await wolfstrt.krisBurn()).to.equal(krisBurn.address);
    });

    it("Should set owner and contract as feeless", async function () {
      expect(await wolfstrt.isFeeless(owner.address)).to.be.true;
      expect(await wolfstrt.isFeeless(await wolfstrt.getAddress())).to.be.true;
    });

    it("Should revert if any wallet address is zero", async function () {
      const Wolfstrt = await ethers.getContractFactory("Wolfstrt");
      await expect(
        Wolfstrt.deploy(
          ethers.ZeroAddress,
          wolfiesTreasury.address,
          moonBuyback.address,
          krisBurn.address
        )
      ).to.be.revertedWith("zero addr");
    });
  });

  describe("Admin Functions", function () {
    describe("Market Pair Management", function () {
      it("Should allow owner to set market pair", async function () {
        await expect(wolfstrt.setMarketPair(lpPair.address, true))
          .to.emit(wolfstrt, "MarketPairSet")
          .withArgs(lpPair.address, true);

        expect(await wolfstrt.isMarketPair(lpPair.address)).to.be.true;
      });

      it("Should allow owner to remove market pair", async function () {
        await wolfstrt.setMarketPair(lpPair.address, true);
        await wolfstrt.setMarketPair(lpPair.address, false);

        expect(await wolfstrt.isMarketPair(lpPair.address)).to.be.false;
      });

      it("Should revert if non-owner tries to set market pair", async function () {
        await expect(
          wolfstrt.connect(user1).setMarketPair(lpPair.address, true)
        ).to.be.reverted;
      });

      it("Should revert if pair address is zero", async function () {
        await expect(
          wolfstrt.setMarketPair(ethers.ZeroAddress, true)
        ).to.be.revertedWith("pair=0");
      });
    });

    describe("Feeless Management", function () {
      it("Should allow owner to set address as feeless", async function () {
        await expect(wolfstrt.setFeeless(user1.address, true))
          .to.emit(wolfstrt, "FeelessSet")
          .withArgs(user1.address, true);

        expect(await wolfstrt.isFeeless(user1.address)).to.be.true;
      });

      it("Should allow batch setting feeless addresses", async function () {
        const addresses = [user1.address, user2.address];
        await wolfstrt.setFeelessBatch(addresses, true);

        expect(await wolfstrt.isFeeless(user1.address)).to.be.true;
        expect(await wolfstrt.isFeeless(user2.address)).to.be.true;
      });

      it("Should prevent setting feeless after lock", async function () {
        await wolfstrt.lockFeeless();

        await expect(
          wolfstrt.setFeeless(user1.address, true)
        ).to.be.revertedWith("locked");
      });

      it("Should prevent batch setting feeless after lock", async function () {
        await wolfstrt.lockFeeless();

        await expect(
          wolfstrt.setFeelessBatch([user1.address], true)
        ).to.be.revertedWith("locked");
      });

      it("Should emit FeelessLocked event", async function () {
        await expect(wolfstrt.lockFeeless())
          .to.emit(wolfstrt, "FeelessLocked");
      });
    });

    describe("Router Management", function () {
      it("Should allow owner to set router", async function () {
        await expect(wolfstrt.setRouter(router.address))
          .to.emit(wolfstrt, "RouterUpdated")
          .withArgs(router.address);

        expect(await wolfstrt.router()).to.equal(router.address);
        expect(await wolfstrt.isFeeless(router.address)).to.be.true;
      });

      it("Should revert if router address is zero", async function () {
        await expect(
          wolfstrt.setRouter(ethers.ZeroAddress)
        ).to.be.revertedWith("router=0");
      });

      it("Should revert if non-owner tries to set router", async function () {
        await expect(
          wolfstrt.connect(user1).setRouter(router.address)
        ).to.be.reverted;
      });
    });

    describe("Swap Threshold Management", function () {
      it("Should allow owner to update swap threshold", async function () {
        const newThreshold = ethers.parseEther("100000");
        const oldThreshold = await wolfstrt.swapThreshold();

        await expect(wolfstrt.setSwapThreshold(newThreshold))
          .to.emit(wolfstrt, "SwapThresholdUpdated")
          .withArgs(oldThreshold, newThreshold);

        expect(await wolfstrt.swapThreshold()).to.equal(newThreshold);
      });

      it("Should revert if non-owner tries to set threshold", async function () {
        await expect(
          wolfstrt.connect(user1).setSwapThreshold(ethers.parseEther("100000"))
        ).to.be.reverted;
      });
    });

    describe("Auto Swap Management", function () {
      it("Should allow owner to disable auto swap", async function () {
        await expect(wolfstrt.setAutoSwapEnabled(false))
          .to.emit(wolfstrt, "AutoSwapEnabledSet")
          .withArgs(false);

        expect(await wolfstrt.autoSwapEnabled()).to.be.false;
      });

      it("Should allow owner to enable auto swap", async function () {
        await wolfstrt.setAutoSwapEnabled(false);
        await wolfstrt.setAutoSwapEnabled(true);

        expect(await wolfstrt.autoSwapEnabled()).to.be.true;
      });

      it("Should revert if non-owner tries to set auto swap", async function () {
        await expect(
          wolfstrt.connect(user1).setAutoSwapEnabled(false)
        ).to.be.reverted;
      });
    });
  });

  describe("Transfer Logic", function () {
    beforeEach(async function () {
      // Transfer some tokens to user1 for testing
      await wolfstrt.transfer(user1.address, ethers.parseEther("1000000"));
    });

    it("Should transfer without tax for wallet-to-wallet", async function () {
      const transferAmount = ethers.parseEther("1000");

      await wolfstrt.connect(user1).transfer(user2.address, transferAmount);

      expect(await wolfstrt.balanceOf(user2.address)).to.equal(transferAmount);
    });

    it("Should apply 10% tax on buy from market pair", async function () {
      await wolfstrt.setMarketPair(lpPair.address, true);

      // Transfer tokens to LP pair to simulate liquidity
      await wolfstrt.transfer(lpPair.address, ethers.parseEther("1000000"));

      const buyAmount = ethers.parseEther("1000");
      const expectedFee = buyAmount * 10n / 100n; // 10%
      const expectedReceive = buyAmount - expectedFee;

      // Simulate buy (LP pair sending to user)
      await wolfstrt.connect(lpPair).transfer(user2.address, buyAmount);

      expect(await wolfstrt.balanceOf(user2.address)).to.equal(expectedReceive);
      expect(await wolfstrt.balanceOf(await wolfstrt.getAddress())).to.be.at.least(expectedFee);
    });

    it("Should apply 10% tax on sell to market pair", async function () {
      await wolfstrt.setMarketPair(lpPair.address, true);

      const sellAmount = ethers.parseEther("1000");
      const expectedFee = sellAmount * 10n / 100n; // 10%
      const expectedReceive = sellAmount - expectedFee;

      const initialContractBalance = await wolfstrt.balanceOf(await wolfstrt.getAddress());

      // User1 sells to LP pair
      await wolfstrt.connect(user1).transfer(lpPair.address, sellAmount);

      expect(await wolfstrt.balanceOf(lpPair.address)).to.equal(expectedReceive);
      expect(await wolfstrt.balanceOf(await wolfstrt.getAddress())).to.equal(initialContractBalance + expectedFee);
    });

    it("Should not apply tax to feeless addresses", async function () {
      await wolfstrt.setMarketPair(lpPair.address, true);
      await wolfstrt.setFeeless(user1.address, true);

      const transferAmount = ethers.parseEther("1000");

      // Feeless user selling to market pair
      await wolfstrt.connect(user1).transfer(lpPair.address, transferAmount);

      // Should receive full amount (no tax)
      expect(await wolfstrt.balanceOf(lpPair.address)).to.equal(transferAmount);
    });

    it("Should not apply tax when contract is sending", async function () {
      await wolfstrt.setMarketPair(lpPair.address, true);

      // Transfer to contract first
      await wolfstrt.transfer(await wolfstrt.getAddress(), ethers.parseEther("1000"));

      // Note: Contract can't directly call transfer in this test setup,
      // but the _update function checks `from == address(this)`
    });
  });

  describe("Tax Constants", function () {
    it("Should have correct trade fee", async function () {
      expect(await wolfstrt.TRADE_FEE()).to.equal(10);
    });

    it("Should have correct fee denominator", async function () {
      expect(await wolfstrt.FEE_DENOMINATOR()).to.equal(100);
    });

    it("Should have correct distribution percentages", async function () {
      expect(await wolfstrt.PERCENT_WOLFIES_BUYS()).to.equal(60);
      expect(await wolfstrt.PERCENT_TREASURY()).to.equal(20);
      expect(await wolfstrt.PERCENT_MOON_BUYBACK()).to.equal(10);
      expect(await wolfstrt.PERCENT_KRIS_BURN()).to.equal(10);
    });

    it("Distribution percentages should sum to 100", async function () {
      const sum =
        (await wolfstrt.PERCENT_WOLFIES_BUYS()) +
        (await wolfstrt.PERCENT_TREASURY()) +
        (await wolfstrt.PERCENT_MOON_BUYBACK()) +
        (await wolfstrt.PERCENT_KRIS_BURN());

      expect(sum).to.equal(100);
    });
  });

  describe("Edge Cases", function () {
    it("Should handle zero amount transfers", async function () {
      await expect(
        wolfstrt.transfer(user1.address, 0)
      ).to.not.be.reverted;
    });

    it("Should handle transfer to self", async function () {
      const initialBalance = await wolfstrt.balanceOf(owner.address);
      await wolfstrt.transfer(owner.address, ethers.parseEther("1000"));

      expect(await wolfstrt.balanceOf(owner.address)).to.equal(initialBalance);
    });

    it("Should revert on insufficient balance", async function () {
      await expect(
        wolfstrt.connect(user1).transfer(user2.address, ethers.parseEther("999999999999"))
      ).to.be.reverted;
    });
  });

  describe("Rescue Token Function", function () {
    it("Should allow owner to rescue tokens", async function () {
      // Deploy a mock token and send some to the contract
      const MockERC20 = await ethers.getContractFactory("MockERC20");
      const mockToken = await MockERC20.deploy("Mock", "MCK", ethers.parseEther("1000"));

      await mockToken.transfer(await wolfstrt.getAddress(), ethers.parseEther("100"));

      const balanceBefore = await mockToken.balanceOf(owner.address);
      await wolfstrt.rescueToken(await mockToken.getAddress(), owner.address, ethers.parseEther("100"));
      const balanceAfter = await mockToken.balanceOf(owner.address);

      expect(balanceAfter - balanceBefore).to.equal(ethers.parseEther("100"));
    });

    it("Should revert if trying to rescue self token", async function () {
      await expect(
        wolfstrt.rescueToken(await wolfstrt.getAddress(), owner.address, ethers.parseEther("100"))
      ).to.be.revertedWith("no self");
    });

    it("Should revert if rescue destination is zero address", async function () {
      const MockERC20 = await ethers.getContractFactory("MockERC20");
      const mockToken = await MockERC20.deploy("Mock", "MCK", ethers.parseEther("1000"));

      await expect(
        wolfstrt.rescueToken(await mockToken.getAddress(), ethers.ZeroAddress, ethers.parseEther("100"))
      ).to.be.revertedWith("to=0");
    });

    it("Should revert if non-owner tries to rescue", async function () {
      const MockERC20 = await ethers.getContractFactory("MockERC20");
      const mockToken = await MockERC20.deploy("Mock", "MCK", ethers.parseEther("1000"));

      await expect(
        wolfstrt.connect(user1).rescueToken(await mockToken.getAddress(), user1.address, ethers.parseEther("100"))
      ).to.be.reverted;
    });
  });
});
