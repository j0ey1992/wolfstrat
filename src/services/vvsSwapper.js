import { ethers } from 'ethers';

// VVS Router ABI - only the functions we need
const VVS_ROUTER_ABI = [
  'function swapExactETHForTokens(uint amountOutMin, address[] calldata path, address to, uint deadline) external payable returns (uint[] memory amounts)',
  'function getAmountsOut(uint amountIn, address[] memory path) public view returns (uint[] memory amounts)'
];

export class VVSSwapper {
  constructor(provider, routerAddress, wcroAddress) {
    this.provider = provider;
    this.routerAddress = routerAddress;
    this.wcroAddress = wcroAddress;
  }

  getRouterContract(signer) {
    return new ethers.Contract(this.routerAddress, VVS_ROUTER_ABI, signer);
  }

  async getAmountOut(amountIn, tokenAddress) {
    try {
      const router = this.getRouterContract(this.provider);
      const path = [this.wcroAddress, tokenAddress];
      const amounts = await router.getAmountsOut(amountIn, path);
      return amounts[1]; // Output token amount
    } catch (error) {
      console.error('Error getting amount out:', error.message);
      return 0n;
    }
  }

  async swapCROForToken(wallet, tokenAddress, croAmount, gasReserve, slippageTolerance = 0.02) {
    try {
      // Reserve gas amount (e.g., 5 CRO)
      const reserveAmount = ethers.parseEther(gasReserve.toString());

      // Check if balance is sufficient to keep reserve
      if (croAmount <= reserveAmount) {
        console.log(`Balance ${ethers.formatEther(croAmount)} CRO is below or equal to gas reserve of ${gasReserve} CRO. Skipping swap.`);
        return { success: false, error: 'Insufficient balance after gas reserve' };
      }

      // Calculate swap amount (total balance - gas reserve)
      const swapAmount = croAmount - reserveAmount;

      console.log(`Total balance: ${ethers.formatEther(croAmount)} CRO`);
      console.log(`Gas reserve: ${gasReserve} CRO`);
      console.log(`Swap amount: ${ethers.formatEther(swapAmount)} CRO`);

      const router = this.getRouterContract(wallet);
      const path = [this.wcroAddress, tokenAddress];

      // Get expected output amount
      const expectedAmountOut = await this.getAmountOut(swapAmount, tokenAddress);

      // Calculate minimum amount with slippage tolerance
      const minAmountOut = expectedAmountOut * BigInt(Math.floor((1 - slippageTolerance) * 10000)) / 10000n;

      // Set deadline to 20 minutes from now
      const deadline = Math.floor(Date.now() / 1000) + 60 * 20;

      console.log(`Expected output: ${ethers.formatEther(expectedAmountOut)}`);
      console.log(`Minimum output: ${ethers.formatEther(minAmountOut)}`);

      const tx = await router.swapExactETHForTokens(
        minAmountOut,
        path,
        wallet.address,
        deadline,
        {
          value: swapAmount,
          gasLimit: process.env.GAS_LIMIT || 300000
        }
      );

      console.log(`Transaction submitted: ${tx.hash}`);
      const receipt = await tx.wait();
      console.log(`Transaction confirmed in block ${receipt.blockNumber}`);

      return { success: true, tx: receipt };
    } catch (error) {
      console.error('Error swapping CRO for token:', error.message);
      return { success: false, error: error.message };
    }
  }
}
