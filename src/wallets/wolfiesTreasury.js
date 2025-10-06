import { WalletMonitor } from '../services/walletMonitor.js';
import { VVSSwapper } from '../services/vvsSwapper.js';

export class WolfiesTreasuryHandler {
  constructor(provider, config) {
    this.monitor = new WalletMonitor(
      provider,
      config.walletAddress,
      config.privateKey,
      'WolfiesTreasury'
    );

    this.swapper = new VVSSwapper(
      provider,
      config.vvsRouterAddress,
      config.wcroAddress
    );

    this.moonTokenAddress = config.moonTokenAddress;
    this.minThreshold = config.minThreshold;
    this.gasReserve = config.gasReserve || 5;
  }

  async initialize() {
    await this.monitor.initialize();
  }

  async checkAndExecute() {
    const { hasNewFunds, balance } = await this.monitor.checkForNewFunds();

    if (hasNewFunds && balance >= this.minThreshold) {
      console.log('[WolfiesTreasury] Executing MOON token purchase...');

      const result = await this.swapper.swapCROForToken(
        this.monitor.wallet,
        this.moonTokenAddress,
        balance,
        this.gasReserve
      );

      if (result.success) {
        console.log('[WolfiesTreasury] Successfully purchased MOON tokens!');
      } else {
        console.error('[WolfiesTreasury] Failed to purchase MOON tokens:', result.error);
      }

      return result;
    }

    return { success: false, reason: 'No new funds or below threshold' };
  }
}
