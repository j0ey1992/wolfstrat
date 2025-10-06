const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("Wolfstrt - Selling Feature Integration Test", function () {
  let wolfstrt;
  let mockRouter;
  let mockWCRO;
  let owner, wolfiesBuys, wolfiesTreasury, moonBuyback, krisBurn;
  let user1, lpPair;

  beforeEach(async function () {
    [owner, wolfiesBuys, wolfiesTreasury, moonBuyback, krisBurn, user1, lpPair] = await ethers.getSigners();

    // Deploy mock WCRO
    const MockERC20 = await ethers.getContractFactory("MockERC20");
    mockWCRO = await MockERC20.deploy("Wrapped CRO", "WCRO", ethers.parseEther("10000000"));

    // Deploy mock router
    const MockRouter = await ethers.getContractFactory("MockVVSRouter");
    mockRouter = await MockRouter.deploy(await mockWCRO.getAddress());

    // Deploy Wolfstrt Testable version
    const Wolfstrt = await ethers.getContractFactory("WolfstrtTestable");
    wolfstrt = await Wolfstrt.deploy(
      wolfiesBuys.address,
      wolfiesTreasury.address,
      moonBuyback.address,
      krisBurn.address,
      await mockWCRO.getAddress()
    );

    // Setup
    await wolfstrt.setRouter(await mockRouter.getAddress());
    await wolfstrt.setMarketPair(lpPair.address, true);
    await wolfstrt.setSwapThreshold(ethers.parseEther("10000")); // Lower threshold for testing

    // Give user1 some tokens
    await wolfstrt.transfer(user1.address, ethers.parseEther("1000000"));

    // Add liquidity to mock router (WCRO)
    await mockWCRO.transfer(await mockRouter.getAddress(), ethers.parseEther("100000"));
  });

  describe("Complete Sell Flow", function () {
    it("Should collect 10% tax when user sells tokens", async function () {
      const sellAmount = ethers.parseEther("1000");
      const expectedTax = sellAmount * 10n / 100n;
      const expectedReceive = sellAmount - expectedTax;

      const contractBalanceBefore = await wolfstrt.balanceOf(await wolfstrt.getAddress());

      await wolfstrt.connect(user1).transfer(lpPair.address, sellAmount);

      const contractBalanceAfter = await wolfstrt.balanceOf(await wolfstrt.getAddress());

      // Contract should have received the tax
      expect(contractBalanceAfter - contractBalanceBefore).to.equal(expectedTax);
      // LP pair should have received 90%
      expect(await wolfstrt.balanceOf(lpPair.address)).to.equal(expectedReceive);
    });

    it("Should trigger auto-swap when threshold is reached", async function () {
      // Sell enough to exceed threshold
      const sellAmount = ethers.parseEther("120000"); // 10% tax = 12,000 tokens (exceeds 10k threshold)

      const tx = await wolfstrt.connect(user1).transfer(lpPair.address, sellAmount);
      const receipt = await tx.wait();

      // Check if swap occurred by looking for events
      const swapEvent = receipt.logs.find(log => {
        try {
          const parsed = wolfstrt.interface.parseLog(log);
          return parsed && parsed.name === "TaxSwappedToWCRO";
        } catch (e) {
          return false;
        }
      });

      // Swap should have been triggered
      expect(swapEvent).to.not.be.undefined;
    });

    it("Should distribute WCRO correctly (60/20/10/10) after swap", async function () {
      // Record initial WCRO balances
      const initialWolfiesBuys = await mockWCRO.balanceOf(wolfiesBuys.address);
      const initialTreasury = await mockWCRO.balanceOf(wolfiesTreasury.address);
      const initialMoonBuyback = await mockWCRO.balanceOf(moonBuyback.address);
      const initialKrisBurn = await mockWCRO.balanceOf(krisBurn.address);

      // Sell tokens to trigger swap
      const sellAmount = ethers.parseEther("120000");
      await wolfstrt.connect(user1).transfer(lpPair.address, sellAmount);

      // Check WCRO distribution
      const wolfiesBuysReceived = (await mockWCRO.balanceOf(wolfiesBuys.address)) - initialWolfiesBuys;
      const treasuryReceived = (await mockWCRO.balanceOf(wolfiesTreasury.address)) - initialTreasury;
      const moonBuybackReceived = (await mockWCRO.balanceOf(moonBuyback.address)) - initialMoonBuyback;
      const krisBurnReceived = (await mockWCRO.balanceOf(krisBurn.address)) - initialKrisBurn;

      const totalDistributed = wolfiesBuysReceived + treasuryReceived + moonBuybackReceived + krisBurnReceived;

      // Verify non-zero distribution
      expect(totalDistributed).to.be.gt(0);

      // Calculate percentages (with 1% tolerance for rounding)
      const wolfiesBuysPercent = Number(wolfiesBuysReceived * 100n / totalDistributed);
      const treasuryPercent = Number(treasuryReceived * 100n / totalDistributed);
      const moonBuybackPercent = Number(moonBuybackReceived * 100n / totalDistributed);
      const krisBurnPercent = Number(krisBurnReceived * 100n / totalDistributed);

      // Verify distribution percentages
      expect(wolfiesBuysPercent).to.be.closeTo(60, 1);
      expect(treasuryPercent).to.be.closeTo(20, 1);
      expect(moonBuybackPercent).to.be.closeTo(10, 1);
      expect(krisBurnPercent).to.be.closeTo(10, 1);
    });

    it("Should not trigger swap when auto-swap is disabled", async function () {
      await wolfstrt.setAutoSwapEnabled(false);

      const sellAmount = ethers.parseEther("120000");
      const tx = await wolfstrt.connect(user1).transfer(lpPair.address, sellAmount);
      const receipt = await tx.wait();

      // Check that no swap event was emitted
      const swapEvent = receipt.logs.find(log => {
        try {
          const parsed = wolfstrt.interface.parseLog(log);
          return parsed && parsed.name === "TaxSwappedToWCRO";
        } catch (e) {
          return false;
        }
      });

      expect(swapEvent).to.be.undefined;

      // Tax should still be collected in contract
      const contractBalance = await wolfstrt.balanceOf(await wolfstrt.getAddress());
      expect(contractBalance).to.be.gt(0);
    });

    it("Should allow manual swap and distribute when called by owner", async function () {
      // Disable auto-swap
      await wolfstrt.setAutoSwapEnabled(false);

      // Sell tokens to accumulate tax
      await wolfstrt.connect(user1).transfer(lpPair.address, ethers.parseEther("50000"));

      const contractBalance = await wolfstrt.balanceOf(await wolfstrt.getAddress());
      expect(contractBalance).to.be.gt(0);

      // Record WCRO balances before manual swap
      const initialWolfiesBuys = await mockWCRO.balanceOf(wolfiesBuys.address);

      // Manual trigger
      await expect(wolfstrt.manualSwapAndDistribute())
        .to.emit(wolfstrt, "TaxSwappedToWCRO");

      // Verify WCRO was distributed
      const finalWolfiesBuys = await mockWCRO.balanceOf(wolfiesBuys.address);
      expect(finalWolfiesBuys).to.be.gt(initialWolfiesBuys);
    });

    it("Should not allow non-owner to trigger manual swap", async function () {
      await expect(
        wolfstrt.connect(user1).manualSwapAndDistribute()
      ).to.be.reverted;
    });

    it("Should handle multiple sells with cumulative tax accumulation", async function () {
      await wolfstrt.setAutoSwapEnabled(false);

      // Multiple small sells
      const sellAmount = ethers.parseEther("5000");
      await wolfstrt.connect(user1).transfer(lpPair.address, sellAmount);
      await wolfstrt.connect(user1).transfer(lpPair.address, sellAmount);
      await wolfstrt.connect(user1).transfer(lpPair.address, sellAmount);

      const contractBalance = await wolfstrt.balanceOf(await wolfstrt.getAddress());
      const expectedTax = sellAmount * 3n * 10n / 100n; // 3 sells * 10% tax

      expect(contractBalance).to.equal(expectedTax);
    });
  });
});
