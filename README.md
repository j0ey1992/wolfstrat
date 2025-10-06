# Treasury Wallet Backend

Automated backend service for managing treasury wallets on Cronos network. Monitors wallet balances and automatically executes token swaps via VVS Finance.

## Features

- **WolfiesTreasury Wallet**: Automatically buys $MOON tokens when CRO is received
- **Kris LP Wallet**: Automatically buys $MOON tokens for liquidity provision
- **KrisBurnWallet**: Automatically buys $KRIS tokens and burns them by sending to dead wallet

## Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment:**
   ```bash
   cp .env.example .env
   ```

3. **Edit `.env` file with your configuration:**
   - Add your wallet private keys (NEVER commit these!)
   - Set token addresses for $MOON and $KRIS
   - Configure VVS Router and WCRO addresses
   - Adjust monitoring interval and thresholds

4. **Start the bot:**
   ```bash
   npm run dev    # Development mode with auto-reload
   npm start      # Production mode
   ```

## API Endpoints

- `GET /` - Health check
- `GET /status` - Bot status and wallet count

## Configuration

### Environment Variables

- `RPC_URL`: Cronos RPC endpoint (default: https://evm.cronos.org)
- `WOLFIES_TREASURY_PRIVATE_KEY`: Private key for WolfiesTreasury wallet
- `KRIS_LP_PRIVATE_KEY`: Private key for Kris LP wallet
- `KRIS_BURN_PRIVATE_KEY`: Private key for Kris Burn wallet
- `MOON_TOKEN_ADDRESS`: $MOON token contract address
- `KRIS_TOKEN_ADDRESS`: $KRIS token contract address
- `VVS_ROUTER_ADDRESS`: VVS Finance router address
- `WCRO_ADDRESS`: Wrapped CRO token address
- `DEAD_WALLET_ADDRESS`: Dead wallet for burning (default: 0x000000000000000000000000000000000000dEaD)
- `MONITORING_INTERVAL`: Check interval in milliseconds (default: 30000)
- `MIN_CRO_THRESHOLD`: Minimum CRO balance to trigger swaps (default: 0.1)

## Wallet Addresses

- **WolfiesTreasury**: 0x46E2B5423F6ff46A8A35861EC9DAfF26af77AB9A
- **Kris LP**: 0x46E2B5423F6ff46A8A35861EC9DAfF26af77AB9A
- **KrisBurnWallet**: 0x2829955d8Aac64f184E363516FDfbb0394042B90

## How It Works

1. The bot continuously monitors configured wallet addresses for CRO balance
2. When new CRO is detected and balance exceeds threshold:
   - **WolfiesTreasury & Kris LP**: Swaps all CRO for $MOON tokens via VVS Router
   - **KrisBurnWallet**: Swaps all CRO for $KRIS tokens, then sends them to the dead wallet
3. All transactions include slippage protection (2% default)
4. Detailed logging for all operations

## Security Notes

- Never commit your `.env` file or private keys
- Keep your private keys secure
- Use dedicated wallets for automated operations
- Monitor transaction logs regularly
- Test with small amounts first

## License

Apache-2.0
