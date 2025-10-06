# Contract Verification Instructions for Cronos Explorer

## Contract Details
- **Contract Address**: `0x0920B79CD5Cdc5E8C929666df3FBd911fFeccA3a`
- **Contract Name**: `WolfstrtOptimized`
- **Compiler Version**: `v0.8.20+commit.a1b79de6`
- **Optimization**: Enabled with 200 runs
- **License**: MIT

## Constructor Arguments (ABI-encoded)
```
00000000000000000000000023deba7f49a6746df5e68d32191851fa98cc0fa2000000000000000000000000a8a0d1f777bc58d0c586ab69ce2c2af875d2cbe400000000000000000000000078ba64cac2d377dc52326a22333789d2ab1f9378000000000000000000000000d3a5ce71a6d70ecca2a8af42e7497d14d210cec1
```

### Decoded Constructor Arguments
1. **wolfiesBuys**: `0x23DeBA7f49A6746dF5E68d32191851fA98cc0FA2`
2. **wolfiesTreasury**: `0xA8a0d1F777bc58D0c586Ab69ce2c2af875D2cbe4`
3. **moonBuyback**: `0x78Ba64CAC2D377Dc52326a22333789d2aB1F9378`
4. **krisBurn**: `0xd3a5Ce71A6d70eCCa2A8af42e7497d14d210CEC1`

---

## Method 1: Using Flattened Contract (RECOMMENDED)

This is the most reliable method for Cronos Explorer.

### Steps:
1. Go to: https://explorer.cronos.org/address/0x0920B79CD5Cdc5E8C929666df3FBd911fFeccA3a/contracts

2. Click **"Verify & Publish"**

3. Fill in the form:
   - **Compiler Type**: `Solidity (Single file)`
   - **Compiler Version**: `v0.8.20+commit.a1b79de6`
   - **Open Source License Type**: `MIT License (MIT)`

4. **Contract Code**:
   - Copy and paste the entire contents of `contracts/Testcontract.flattened.sol`

5. **Constructor Arguments**:
   ```
   00000000000000000000000023deba7f49a6746df5e68d32191851fa98cc0fa2000000000000000000000000a8a0d1f777bc58d0c586ab69ce2c2af875d2cbe400000000000000000000000078ba64cac2d377dc52326a22333789d2ab1f9378000000000000000000000000d3a5ce71a6d70ecca2a8af42e7497d14d210cec1
   ```

6. **Optimization**: `Yes`
   - **Runs**: `200`

7. Click **"Verify & Publish"**

---

## Method 2: Using Standard JSON Input

If the flattened version doesn't work, try this method.

### Steps:
1. Go to: https://explorer.cronos.org/address/0x0920B79CD5Cdc5E8C929666df3FBd911fFeccA3a/contracts

2. Click **"Verify & Publish"**

3. Fill in the form:
   - **Compiler Type**: `Solidity (Standard Json Input)`
   - **Compiler Version**: `v0.8.20+commit.a1b79de6`
   - **Open Source License Type**: `MIT License (MIT)`

4. **Upload File**:
   - Upload `verification-input.json`

5. **Constructor Arguments**:
   ```
   00000000000000000000000023deba7f49a6746df5e68d32191851fa98cc0fa2000000000000000000000000a8a0d1f777bc58d0c586ab69ce2c2af875d2cbe400000000000000000000000078ba64cac2d377dc52326a22333789d2ab1f9378000000000000000000000000d3a5ce71a6d70ecca2a8af42e7497d14d210cec1
   ```

6. Click **"Verify & Publish"**

---

## Files Generated

- **`contracts/Testcontract.flattened.sol`** - Single file with all imports inlined (34KB)
- **`verification-input.json`** - Standard JSON input format (29KB)
- **`VERIFICATION_INSTRUCTIONS.md`** - This file

---

## Troubleshooting

### "Unmatched" Error
This means the bytecode on-chain doesn't match the compiled bytecode. Check:

1. ✅ **Compiler version is exact**: `v0.8.20+commit.a1b79de6`
2. ✅ **Optimization settings match**: Enabled with 200 runs
3. ✅ **Constructor arguments are correct** (order and values)
4. ✅ **Using the correct source file** (Testcontract.sol, not WolfstrtOptimized.sol)

### Still Having Issues?

Try these alternatives:
1. Use the **flattened contract** method instead of Standard JSON
2. Double-check you're verifying the correct contract address
3. Ensure the contract was compiled with the exact same Hardhat settings

---

## Quick Check Script

Run this to verify your deployed contract details:
```bash
node scripts/check-deployed-contract.js
```

This will show you the token name and symbol on-chain to confirm you're verifying the right contract.
