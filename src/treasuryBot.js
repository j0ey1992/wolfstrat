import { ethers } from 'ethers';
import dotenv from 'dotenv';
import { WolfiesTreasuryHandler } from './wallets/wolfiesTreasury.js';
import { KrisLPHandler } from './wallets/krisLP.js';
import { KrisBurnHandler } from './wallets/krisBurn.js';

dotenv.config();

export class TreasuryBot {
  constructor() {
    // Initialize provider
    this.provider = new ethers.JsonRpcProvider(process.env.RPC_URL);

    // Configuration
    const sharedConfig = {
      vvsRouterAddress: process.env.VVS_ROUTER_ADDRESS,
      wcroAddress: process.env.WCRO_ADDRESS,
      moonTokenAddress: process.env.MOON_TOKEN_ADDRESS,
      krisTokenAddress: process.env.KRIS_TOKEN_ADDRESS,
      deadWalletAddress: process.env.DEAD_WALLET_ADDRESS,
      minThreshold: ethers.parseEther(process.env.MIN_CRO_THRESHOLD || '0.1'),
      gasReserve: parseFloat(process.env.GAS_RESERVE_CRO || '5')
    };

    // Initialize wallet handlers
    this.handlers = [];

    // WolfiesTreasury wallet
    if (process.env.WOLFIES_TREASURY_PRIVATE_KEY) {
      this.handlers.push(
        new WolfiesTreasuryHandler(this.provider, {
          ...sharedConfig,
          walletAddress: '0x46E2B5423F6ff46A8A35861EC9DAfF26af77AB9A',
          privateKey: process.env.WOLFIES_TREASURY_PRIVATE_KEY
        })
      );
    }

    // Kris LP wallet
    if (process.env.KRIS_LP_PRIVATE_KEY) {
      this.handlers.push(
        new KrisLPHandler(this.provider, {
          ...sharedConfig,
          walletAddress: '0x46E2B5423F6ff46A8A35861EC9DAfF26af77AB9A',
          privateKey: process.env.KRIS_LP_PRIVATE_KEY
        })
      );
    }

    // Kris Burn wallet
    if (process.env.KRIS_BURN_PRIVATE_KEY) {
      this.handlers.push(
        new KrisBurnHandler(this.provider, {
          ...sharedConfig,
          walletAddress: '0x2829955d8Aac64f184E363516FDfbb0394042B90',
          privateKey: process.env.KRIS_BURN_PRIVATE_KEY
        })
      );
    }

    this.monitoringInterval = parseInt(process.env.MONITORING_INTERVAL || '30000');
    this.isRunning = false;
  }

  async initialize() {
    console.log('🤖 Initializing Treasury Bot...');
    console.log(`📡 Connected to: ${process.env.RPC_URL}`);
    console.log(`👛 Monitoring ${this.handlers.length} wallets`);
    console.log(`⏱️  Check interval: ${this.monitoringInterval / 1000}s\n`);

    // Initialize all handlers
    for (const handler of this.handlers) {
      await handler.initialize();
    }

    console.log('✅ Treasury Bot initialized!\n');
  }

  async monitorWallets() {
    console.log(`🔍 Checking wallets... [${new Date().toLocaleString()}]`);

    const results = await Promise.allSettled(
      this.handlers.map(handler => handler.checkAndExecute())
    );

    results.forEach((result, index) => {
      if (result.status === 'rejected') {
        console.error(`Error in handler ${index}:`, result.reason);
      }
    });
  }

  async start() {
    if (this.isRunning) {
      console.log('⚠️  Bot is already running');
      return;
    }

    await this.initialize();
    this.isRunning = true;

    // Initial check
    await this.monitorWallets();

    // Set up interval
    this.intervalId = setInterval(async () => {
      await this.monitorWallets();
    }, this.monitoringInterval);

    console.log('🚀 Treasury Bot is now running...\n');
  }

  stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.isRunning = false;
      console.log('🛑 Treasury Bot stopped');
    }
  }
}

// Handle graceful shutdown
process.on('SIGINT', () => {
  console.log('\n👋 Shutting down gracefully...');
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('\n👋 Shutting down gracefully...');
  process.exit(0);
});
