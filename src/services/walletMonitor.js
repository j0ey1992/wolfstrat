import { ethers } from 'ethers';

export class WalletMonitor {
  constructor(provider, walletAddress, privateKey, name) {
    this.provider = provider;
    this.walletAddress = walletAddress;
    this.wallet = new ethers.Wallet(privateKey, provider);
    this.name = name;
    this.lastBalance = 0n;
  }

  async getCurrentBalance() {
    try {
      const balance = await this.provider.getBalance(this.walletAddress);
      return balance;
    } catch (error) {
      console.error(`[${this.name}] Error getting balance:`, error.message);
      return 0n;
    }
  }

  async checkForNewFunds() {
    const currentBalance = await this.getCurrentBalance();

    if (currentBalance > this.lastBalance && currentBalance > 0n) {
      const newFunds = currentBalance - this.lastBalance;
      console.log(`[${this.name}] New funds detected: ${ethers.formatEther(newFunds)} CRO`);
      this.lastBalance = currentBalance;
      return { hasNewFunds: true, balance: currentBalance, newFunds };
    }

    this.lastBalance = currentBalance;
    return { hasNewFunds: false, balance: currentBalance, newFunds: 0n };
  }

  async initialize() {
    this.lastBalance = await this.getCurrentBalance();
    console.log(`[${this.name}] Initialized with balance: ${ethers.formatEther(this.lastBalance)} CRO`);
  }
}
