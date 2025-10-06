import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import { ethers } from 'ethers';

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

// Encode constructor arguments
function encodeConstructorArgs() {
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

// Read the contract source
const contractPath = path.join(__dirname, '../contracts/Testcontract.sol');
const contractSource = fs.readFileSync(contractPath, 'utf8');

// Read OpenZeppelin contracts from node_modules
const ozPath = path.join(__dirname, '../node_modules/@openzeppelin/contracts');

function readOZContract(relativePath) {
    const fullPath = path.join(ozPath, relativePath);
    return fs.readFileSync(fullPath, 'utf8');
}

// Read all required OpenZeppelin contracts
const sources = {
    'contracts/Testcontract.sol': {
        content: contractSource
    }
};

// Add all OpenZeppelin imports
const ozImports = [
    'token/ERC20/ERC20.sol',
    'token/ERC20/IERC20.sol',
    'token/ERC20/extensions/IERC20Metadata.sol',
    'utils/Context.sol',
    'access/Ownable.sol'
];

ozImports.forEach(importPath => {
    sources[`@openzeppelin/contracts/${importPath}`] = {
        content: readOZContract(importPath)
    };
});

// Create standard JSON input matching Hardhat's exact format
const standardJsonInput = {
    language: 'Solidity',
    sources: sources,
    settings: {
        optimizer: {
            enabled: true,
            runs: 200
        },
        evmVersion: 'paris',
        outputSelection: {
            '*': {
                '*': [
                    'abi',
                    'evm.bytecode',
                    'evm.deployedBytecode',
                    'evm.methodIdentifiers',
                    'metadata'
                ],
                '': [
                    'ast'
                ]
            }
        },
        metadata: {
            useLiteralContent: true
        }
    }
};

const constructorArguments = encodeConstructorArgs();

console.log('═══════════════════════════════════════════════════════════');
console.log('Contract Verification Data for Cronos Explorer');
console.log('═══════════════════════════════════════════════════════════\n');

console.log('📝 Contract Details:');
console.log('-----------------------------------------------------------');
console.log('Contract Address:', CONTRACT_ADDRESS);
console.log('Contract Name:', `contracts/Testcontract.sol:${CONTRACT_NAME}`);
console.log('Compiler Version:', COMPILER_VERSION);
console.log('Optimization:', 'Yes (200 runs)');
console.log('EVM Version:', 'paris');
console.log('\n');

console.log('🔧 Constructor Arguments (ABI-encoded):');
console.log('-----------------------------------------------------------');
console.log(constructorArguments);
console.log('\n');

console.log('📋 Constructor Arguments (decoded):');
console.log('-----------------------------------------------------------');
console.log('1. wolfiesBuys    :', CONSTRUCTOR_ARGS.wolfiesBuys);
console.log('2. wolfiesTreasury:', CONSTRUCTOR_ARGS.wolfiesTreasury);
console.log('3. moonBuyback    :', CONSTRUCTOR_ARGS.moonBuyback);
console.log('4. krisBurn       :', CONSTRUCTOR_ARGS.krisBurn);
console.log('\n');

console.log('📄 Standard JSON Input:');
console.log('-----------------------------------------------------------');
console.log('Saved to: verification-input.json');
fs.writeFileSync(
    path.join(__dirname, '../verification-input.json'),
    JSON.stringify(standardJsonInput, null, 2)
);

console.log('\n');
console.log('✅ Next Steps:');
console.log('-----------------------------------------------------------');
console.log('1. Go to: https://explorer.cronos.org/address/' + CONTRACT_ADDRESS + '/contracts');
console.log('2. Click "Verify & Publish"');
console.log('3. Select these options:');
console.log('   - Compiler Type: Solidity (Standard Json Input)');
console.log('   - Compiler Version:', COMPILER_VERSION);
console.log('   - Open Source License Type: MIT');
console.log('4. Upload the file: verification-input.json');
console.log('5. Paste Constructor Arguments:', constructorArguments);
console.log('6. Click "Verify & Publish"');
console.log('\n');
console.log('═══════════════════════════════════════════════════════════');