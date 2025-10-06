import express from 'express';
import { TreasuryBot } from './src/treasuryBot.js';

const app = express();

// Health check endpoint
app.get('/', (req, res) => {
  res.json({
    status: 'running',
    service: 'Treasury Bot Backend',
    timestamp: new Date().toISOString()
  });
});

// Status endpoint
app.get('/status', (req, res) => {
  res.json({
    isRunning: bot?.isRunning || false,
    wallets: bot?.handlers?.length || 0,
    timestamp: new Date().toISOString()
  });
});

const port = parseInt(process.env.PORT) || 3000;
app.listen(port, () => {
  console.log(`🌐 API server listening on port ${port}`);
});

// Initialize and start the Treasury Bot
const bot = new TreasuryBot();
bot.start().catch(error => {
  console.error('❌ Failed to start Treasury Bot:', error);
  process.exit(1);
});
