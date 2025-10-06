import { ethers } from 'ethers';

const CONTRACT_ADDRESS = '0x0920B79CD5Cdc5E8C929666df3FBd911fFeccA3a';
const RPC_URL = 'https://evm.cronos.org';

const ERC20_ABI = [
    'function name() view returns (string)',
    'function symbol() view returns (string)',
    'function decimals() view returns (uint8)',
    'function totalSupply() view returns (uint256)'
];

async function checkContract() {
    try {
        const provider = new ethers.JsonRpcProvider(RPC_URL);
        const contract = new ethers.Contract(CONTRACT_ADDRESS, ERC20_ABI, provider);

        console.log('Checking deployed contract at:', CONTRACT_ADDRESS);
        console.log('-----------------------------------------------------------\n');

        const name = await contract.name();
        const symbol = await contract.symbol();
        const decimals = await contract.decimals();
        const totalSupply = await contract.totalSupply();

        console.log('Token Name     :', name);
        console.log('Token Symbol   :', symbol);
        console.log('Decimals       :', decimals.toString());
        console.log('Total Supply   :', ethers.formatUnits(totalSupply, decimals), symbol);

        console.log('\n-----------------------------------------------------------');

        if (name === 'Wolfstrt' && symbol === 'WOLFSTRT') {
            console.log('✅ Use contracts/WolfstrtOptimized.sol for verification');
        } else if (name === 'TestToken' && symbol === 'Testtoken') {
            console.log('✅ Use contracts/Testcontract.sol for verification (current)');
        } else {
            console.log('⚠️  Unexpected token name/symbol. Verify your contract source.');
        }

    } catch (error) {
        console.error('Error:', error.message);
    }
}

checkContract();
