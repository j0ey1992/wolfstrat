import axios from 'axios';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Contract details
const CONTRACT_ADDRESS = '0x0920B79CD5Cdc5E8C929666df3FBd911fFeccA3a';
const CONTRACT_NAME = 'WolfstrtOptimized';
const COMPILER_VERSION = 'v0.8.20+commit.a1b79de6';

// Constructor arguments
const CONSTRUCTOR_ARGS = {
    wolfiesBuys: '0x23DeBA7f49A6746dF5E68d32191851fA98cc0FA2',
    wolfiesTreasury: '0xA8a0d1F777bc58D0c586Ab69ce2c2af875D2cbe4',
    krisBurn: '0xd3a5Ce71A6d70eCCa2A8af42e7497d14d210CEC1',
    moonBuyback: '0x78Ba64CAC2D377Dc52326a22333789d2aB1F9378'
};

// Read the contract source
const contractPath = path.join(__dirname, '../contracts/Testcontract.sol');
const contractSource = fs.readFileSync(contractPath, 'utf8');

// Read OpenZeppelin contracts from node_modules
const ozPath = path.join(__dirname, '../node_modules/@openzeppelin/contracts');

function readOZContract(relativePath) {
    const fullPath = path.join(ozPath, relativePath);
    return fs.readFileSync(fullPath, 'utf8');
}

// Encode constructor arguments
async function encodeConstructorArgs() {
    // Using ethers AbiCoder to encode the constructor arguments
    const { ethers } = await import('ethers');
    const abiCoder = new ethers.AbiCoder();

    const encoded = abiCoder.encode(
        ['address', 'address', 'address', 'address'],
        [
            CONSTRUCTOR_ARGS.wolfiesBuys,
            CONSTRUCTOR_ARGS.wolfiesTreasury,
            CONSTRUCTOR_ARGS.moonBuyback,
            CONSTRUCTOR_ARGS.krisBurn
        ]
    );

    // Remove '0x' prefix
    return encoded.slice(2);
}

// Create standard JSON input
const standardJsonInput = {
    language: 'Solidity',
    sources: {
        'contracts/Testcontract.sol': {
            content: contractSource
        },
        '@openzeppelin/contracts/token/ERC20/ERC20.sol': {
            content: readOZContract('token/ERC20/ERC20.sol')
        },
        '@openzeppelin/contracts/token/ERC20/IERC20.sol': {
            content: readOZContract('token/ERC20/IERC20.sol')
        },
        '@openzeppelin/contracts/token/ERC20/extensions/IERC20Metadata.sol': {
            content: readOZContract('token/ERC20/extensions/IERC20Metadata.sol')
        },
        '@openzeppelin/contracts/utils/Context.sol': {
            content: readOZContract('utils/Context.sol')
        },
        '@openzeppelin/contracts/access/Ownable.sol': {
            content: readOZContract('access/Ownable.sol')
        }
    },
    settings: {
        optimizer: {
            enabled: true,
            runs: 200
        },
        evmVersion: 'paris',
        outputSelection: {
            '*': {
                '*': [
                    'evm.bytecode',
                    'evm.deployedBytecode',
                    'devdoc',
                    'userdoc',
                    'metadata',
                    'abi'
                ]
            }
        }
    }
};

async function verifyContract(apiKey) {
    const constructorArguments = await encodeConstructorArgs();

    console.log('Constructor Arguments (encoded):', constructorArguments);
    console.log('\nSubmitting verification...\n');

    const formData = new URLSearchParams();
    formData.append('module', 'contract');
    formData.append('action', 'verifysourcecode');
    formData.append('contractname', `contracts/Testcontract.sol:${CONTRACT_NAME}`);
    formData.append('contractaddress', CONTRACT_ADDRESS);
    formData.append('compilerversion', COMPILER_VERSION);
    formData.append('constructorArguments', constructorArguments);
    formData.append('codeformat', 'solidity-standard-json-input');
    formData.append('sourceCode', JSON.stringify(standardJsonInput));

    try {
        const response = await axios.post(
            `https://explorer-api.cronos.org/mainnet/api/v2?apikey=${apiKey}`,
            formData,
            {
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded'
                }
            }
        );

        console.log('Response:', JSON.stringify(response.data, null, 2));

        if (response.data.status === '1') {
            console.log('\n✅ Verification submitted successfully!');
            console.log('GUID:', response.data.result);
            console.log('\nYou can check the verification status at:');
            console.log(`https://explorer.cronos.org/address/${CONTRACT_ADDRESS}/contracts#address-tabs`);
        } else {
            console.log('\n❌ Verification failed:', response.data.message);
        }
    } catch (error) {
        console.error('Error:', error.response?.data || error.message);
    }
}

// Get API key from command line or environment
const apiKey = process.argv[2] || process.env.CRONOS_API_KEY;

if (!apiKey) {
    console.error('Please provide a Cronos Explorer API key:');
    console.error('node scripts/verify-cronos.js YOUR_API_KEY');
    console.error('\nOr set CRONOS_API_KEY environment variable');
    process.exit(1);
}

verifyContract(apiKey);
