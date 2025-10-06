import { ethers } from 'ethers';
import { WalletMonitor } from '../services/walletMonitor.js';
import { VVSSwapper } from '../services/vvsSwapper.js';

// ERC20 ABI - only the transfer function we need
const ERC20_ABI = [
  'function transfer(address to, uint256 amount) public returns (bool)',
  'function balanceOf(address account) public view returns (uint256)'
];

export class KrisBurnHandler {
  constructor(provider, config) {
    this.monitor = new WalletMonitor(
      provider,
      config.walletAddress,
      config.privateKey,
      'KrisBurn'
    );

    this.swapper = new VVSSwapper(
      provider,
      config.vvsRouterAddress,
      config.wcroAddress
    );

    this.krisTokenAddress = config.krisTokenAddress;
    this.deadWalletAddress = config.deadWalletAddress;
    this.minThreshold = config.minThreshold;
    this.gasReserve = config.gasReserve || 5;
    this.provider = provider;
  }

  async initialize() {
    await this.monitor.initialize();
  }

  async burnTokens(amount) {
    try {
      const krisToken = new ethers.Contract(
        this.krisTokenAddress,
        ERC20_ABI,
        this.monitor.wallet
      );

      console.log(`[KrisBurn] Burning ${ethers.formatEther(amount)} KRIS tokens...`);

      const tx = await krisToken.transfer(this.deadWalletAddress, amount, {
        gasLimit: process.env.GAS_LIMIT || 300000
      });

      console.log(`[KrisBurn] Burn transaction submitted: ${tx.hash}`);
      const receipt = await tx.wait();
      console.log(`[KrisBurn] Burn confirmed in block ${receipt.blockNumber}`);

      return { success: true, tx: receipt };
    } catch (error) {
      console.error('[KrisBurn] Error burning tokens:', error.message);
      return { success: false, error: error.message };
    }
  }

  async checkAndExecute() {
    const { hasNewFunds, balance } = await this.monitor.checkForNewFunds();

    if (hasNewFunds && balance >= this.minThreshold) {
      console.log('[KrisBurn] Executing KRIS token purchase and burn...');

      // Step 1: Swap CRO for KRIS tokens
      const swapResult = await this.swapper.swapCROForToken(
        this.monitor.wallet,
        this.krisTokenAddress,
        balance,
        this.gasReserve
      );

      if (!swapResult.success) {
        console.error('[KrisBurn] Failed to purchase KRIS tokens:', swapResult.error);
        return swapResult;
      }

      console.log('[KrisBurn] Successfully purchased KRIS tokens!');

      // Step 2: Get KRIS token balance
      const krisToken = new ethers.Contract(
        this.krisTokenAddress,
        ERC20_ABI,
        this.provider
      );

      const krisBalance = await krisToken.balanceOf(this.monitor.wallet.address);
      console.log(`[KrisBurn] KRIS balance: ${ethers.formatEther(krisBalance)}`);

      // Step 3: Burn all KRIS tokens
      if (krisBalance > 0n) {
        const burnResult = await this.burnTokens(krisBalance);
        if (burnResult.success) {
          console.log('[KrisBurn] Successfully burned KRIS tokens!');
        }
        return burnResult;
      }

      return { success: true, message: 'No KRIS tokens to burn' };
    }

    return { success: false, reason: 'No new funds or below threshold' };
  }
}
