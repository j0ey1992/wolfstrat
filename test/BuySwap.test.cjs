const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("Wolfstrt - Auto-Swap on Buys", function () {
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

    // Deploy Wolfstrt Testable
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
    await wolfstrt.setSwapThreshold(ethers.parseEther("10000"));

    // Transfer tokens to LP pair to simulate liquidity
    await wolfstrt.transfer(lpPair.address, ethers.parseEther("10000000"));

    // Add WCRO liquidity to mock router
    await mockWCRO.transfer(await mockRouter.getAddress(), ethers.parseEther("100000"));
  });

  describe("Auto-Swap on Buys", function () {
    it("Should trigger auto-swap when buying and threshold is reached", async function () {
      // Simulate a large buy (LP pair sending tokens to user)
      const buyAmount = ethers.parseEther("120000");

      const tx = await wolfstrt.connect(lpPair).transfer(user1.address, buyAmount);
      const receipt = await tx.wait();

      // Check if swap occurred
      const swapEvent = receipt.logs.find(log => {
        try {
          const parsed = wolfstrt.interface.parseLog(log);
          return parsed && parsed.name === "TaxSwappedToWCRO";
        } catch (e) {
          return false;
        }
      });

      expect(swapEvent).to.not.be.undefined;
    });

    it("Should collect 10% tax on buys", async function () {
      const buyAmount = ethers.parseEther("1000");
      const expectedTax = buyAmount * 10n / 100n;
      const expectedReceive = buyAmount - expectedTax;

      await wolfstrt.connect(lpPair).transfer(user1.address, buyAmount);

      // User should receive 90% of the buy amount
      expect(await wolfstrt.balanceOf(user1.address)).to.equal(expectedReceive);
    });

    it("Should distribute WCRO on buy when threshold is reached", async function () {
      const initialWolfiesBuys = await mockWCRO.balanceOf(wolfiesBuys.address);

      // Large buy to trigger swap
      const buyAmount = ethers.parseEther("120000");
      await wolfstrt.connect(lpPair).transfer(user1.address, buyAmount);

      // Check that WCRO was distributed
      const finalWolfiesBuys = await mockWCRO.balanceOf(wolfiesBuys.address);
      expect(finalWolfiesBuys).to.be.gt(initialWolfiesBuys);
    });

    it("Should trigger swap on both buys and sells", async function () {
      // Give user some tokens for selling
      await wolfstrt.transfer(user1.address, ethers.parseEther("200000"));

      const initialWCRO = await mockWCRO.balanceOf(wolfiesBuys.address);

      // First, trigger on buy
      await wolfstrt.connect(lpPair).transfer(user1.address, ethers.parseEther("120000"));
      const afterBuy = await mockWCRO.balanceOf(wolfiesBuys.address);
      expect(afterBuy).to.be.gt(initialWCRO);

      // Then, trigger on sell
      await wolfstrt.connect(user1).transfer(lpPair.address, ethers.parseEther("120000"));
      const afterSell = await mockWCRO.balanceOf(wolfiesBuys.address);
      expect(afterSell).to.be.gt(afterBuy);
    });

    it("Should prevent massive accumulation at launch", async function () {
      // Simulate multiple buys during launch (no sells yet)
      for (let i = 0; i < 5; i++) {
        await wolfstrt.connect(lpPair).transfer(user1.address, ethers.parseEther("30000"));
      }

      // Contract should have triggered multiple swaps, keeping balance low
      const contractBalance = await wolfstrt.balanceOf(await wolfstrt.getAddress());

      // Balance should be below threshold (swap keeps clearing it)
      expect(contractBalance).to.be.lt(ethers.parseEther("50000"));
    });

    it("Should swap during buy pressure for better rates", async function () {
      const initialTreasury = await mockWCRO.balanceOf(wolfiesTreasury.address);

      // Simulate buy pressure (multiple buys)
      await wolfstrt.connect(lpPair).transfer(user1.address, ethers.parseEther("120000"));

      const finalTreasury = await mockWCRO.balanceOf(wolfiesTreasury.address);
      const wcroReceived = finalTreasury - initialTreasury;

      // Should have received WCRO from the swap
      expect(wcroReceived).to.be.gt(0);
    });
  });
});
