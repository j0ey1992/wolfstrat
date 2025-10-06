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

// Read the verification input JSON
const verificationInputPath = path.join(__dirname, '../verification-input.json');
const standardJsonInput = JSON.parse(fs.readFileSync(verificationInputPath, 'utf8'));

// Constructor arguments (already encoded)
const CONSTRUCTOR_ARGS = '00000000000000000000000023deba7f49a6746df5e68d32191851fa98cc0fa2000000000000000000000000a8a0d1f777bc58d0c586ab69ce2c2af875d2cbe400000000000000000000000078ba64cac2d377dc52326a22333789d2ab1f9378000000000000000000000000d3a5ce71a6d70ecca2a8af42e7497d14d210cec1';

async function verifyContract(apiKey) {
    console.log('Submitting verification to Cronos Explorer API...\n');

    const formData = new URLSearchParams();
    formData.append('module', 'contract');
    formData.append('action', 'verifysourcecode');
    formData.append('contractname', `contracts/Testcontract.sol:${CONTRACT_NAME}`);
    formData.append('contractaddress', CONTRACT_ADDRESS);
    formData.append('compilerversion', COMPILER_VERSION);
    formData.append('constructorArguments', CONSTRUCTOR_ARGS);
    formData.append('codeformat', 'solidity-standard-json-input');
    formData.append('sourceCode', JSON.stringify(standardJsonInput));

    const apiUrl = apiKey
        ? `https://explorer-api.cronos.org/mainnet/api/v2?apikey=${apiKey}`
        : 'https://explorer-api.cronos.org/mainnet/api/v2';

    console.log('API Endpoint:', apiUrl.replace(apiKey || '', '***'));
    console.log('Contract Address:', CONTRACT_ADDRESS);
    console.log('Contract Name:', `contracts/Testcontract.sol:${CONTRACT_NAME}`);
    console.log('Compiler Version:', COMPILER_VERSION);
    console.log('\n');

    try {
        const response = await axios.post(
            apiUrl,
            formData.toString(),
            {
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded',
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
                },
                maxRedirects: 5,
                validateStatus: function (status) {
                    return status < 500; // Accept any status less than 500
                }
            }
        );

        console.log('Response Status:', response.status);
        console.log('Response Data:', JSON.stringify(response.data, null, 2));

        if (response.data.status === '1') {
            console.log('\n✅ Verification submitted successfully!');
            console.log('GUID:', response.data.result);
            console.log('\nYou can check the verification status at:');
            console.log(`https://explorer.cronos.org/address/${CONTRACT_ADDRESS}/contracts#address-tabs`);
        } else {
            console.log('\n❌ Verification failed');
            if (response.data.message) {
                console.log('Message:', response.data.message);
            }
            if (response.data.result) {
                console.log('Result:', response.data.result);
            }
        }
    } catch (error) {
        console.error('\n❌ Error occurred:');
        if (error.response) {
            console.error('Status:', error.response.status);
            console.error('Data:', error.response.data);
        } else if (error.request) {
            console.error('No response received from server');
            console.error('Error:', error.message);
        } else {
            console.error('Error:', error.message);
        }
    }
}

// Get API key from command line or environment (optional for Cronos Explorer)
const apiKey = process.argv[2] || process.env.CRONOS_API_KEY || '';

if (!apiKey) {
    console.log('⚠️  No API key provided. Attempting without API key...');
    console.log('If this fails, you may need to obtain an API key from Cronos Explorer.\n');
}

verifyContract(apiKey);
