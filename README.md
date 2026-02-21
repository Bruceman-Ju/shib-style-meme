# Shib Style Meme Token Contract

A fully-featured meme token smart contract with automated liquidity provision, dynamic tax mechanisms, and integration 
with Uniswap V2 and Chainlink Automation.

## Project Overview

This project implements a Shib-style meme token with the following features:

- **ERC20 Token Standard**: Implements the standard ERC20 token interface
- **Transfer Taxes**: Dynamic buy/sell taxes to generate liquidity
- **Automated Liquidity Provision**: Uses Chainlink Automation to automatically add liquidity when threshold is reached
- **Uniswap V2 Integration**: Direct integration with Uniswap V2 for trading and liquidity provision
- **Owner Controls**: Configurable tax rates and trading enable/disable functionality

### Key Features

- **Buy/Sell Taxes**: 3% buy tax and 3% sell tax (configurable by owner)
- **Auto Liquidity**: Accumulated taxes are automatically converted to liquidity when threshold is reached
- **Trading Control**: Owner can enable/disable trading before launch
- **Chainlink Automation**: Uses Chainlink Automation for automated liquidity provision
- **Security**: Ownership controls and validation checks throughout

## Directory Structure

```
meme-contract/
├── contracts/                 # Smart contract source files
│   ├── MemeToken.sol          # Main meme token contract
│   └── mock/                  # Mock contracts for testing
│       ├── MockChainlinkAutomation.sol
│       ├── MockUniswapV2Core.sol
│       └── MockUniswapV2Periphery.sol
├── scripts/                   # Deployment and utility scripts
│   └── deploy.js              # Main deployment script
├── test/                      # Test files
│   └── MemeToken.test.js      # Token tests
├── mythril/                   # Hardhat ignition deployment modules
│   └── solc-json.json         # Mythril opensource audit tool json
├── artifacts/                 # Compiled contract artifacts
├── cache/                     # Hardhat compilation cache
├── node_modules/              # NPM dependencies
├── hardhat.config.js          # Hardhat configuration
├── package.json               # Project dependencies and scripts
└── README.md                  # This file
```

## Prerequisites

- Node.js (v22 or higher)
- npm package manager
- Hardhat development environment
- An Ethereum wallet with testnet/mainnet ETH for deployment
- Alchemy or Infura RPC URL for network access

## Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd meme-contract
```

2. Install dependencies:
```bash
npm install
```

3. Create a `.env` file in the root directory with the following variables:
```env
MAINNET_RPC_URL=your_mainnet_rpc_url
SEPOLIA_RPC_URL=your_sepolia_rpc_url
PRIVATE_KEY=your_wallet_private_key
ETHERSCAN_API_KEY=your_etherscan_api_key
```

## Available Commands

### Compile Contracts
```bash
npx hardhat clean
npx hardhat compile
```

### Run Tests
```bash
npx hardhat test
```

### Deploy to Network
```bash
# Deploy to Sepolia testnet
npx hardhat run scripts/deploy.js --network sepolia

# Deploy to local hardhat network
npx hardhat run scripts/deploy.js --network localhost
```

### Deploy to Forked Mainnet
```bash
# Fork mainnet and test locally
FORK=true npx hardhat test

# Run deploy scripts on forked mainnet
FORK=true npx hardhat run scripts/deploy.js
```

### Verify on Etherscan
```bash
npx hardhat verify --network sepolia CONTRACT_ADDRESS "PARAMETER_VALUES"
```

### Other Hardhat Commands
```bash
# Get network information
npx hardhat node

# Clean cache and artifacts
npx hardhat clean
```

## Contract Details

### MemeToken.sol

The main contract implements:

- **Initial Supply**: 1,000,000 tokens minted to deployer
- **Tax Mechanism**: 
  - Buy tax: 3% (configurable up to 10%)
  - Sell tax: 3% (configurable up to 10%)
- **Liquidity Threshold**: 1,000 tokens worth of tax collected triggers automated liquidity provision
- **Maximum Process Amount**: 10,000 tokens processed per liquidity provision

### Key Functions

- `enableTrading()`: Enables trading for all users (owner only)
- `setTaxFees(uint256 _buyTax, uint256 _sellTax)`: Updates buy/sell tax rates (owner only)
- `checkUpkeep(bytes)`: Chainlink Automation check function
- `performUpkeep(bytes)`: Chainlink Automation perform function for liquidity provision
- `transfer(address, uint256)`: Standard ERC20 transfer with tax collection
- `transferFrom(address, address, uint256)`: Standard ERC20 transferFrom with tax collection

### Chainlink Automation Integration

The contract implements `AutomationCompatibleInterface` to work with Chainlink Automation:

- `checkUpkeep()`: Returns true when accumulated liquidity exceeds threshold
- `performUpkeep()`: Executes liquidity provision when triggered by Chainlink Automation

## Deployment Process

The deployment script:

1. Deploys the MemeToken contract with the Uniswap V2 Router address
2. Approves the router to spend tokens for liquidity provision
3. Adds initial liquidity to the token/ETH pair
4. Enables trading for all users

## Security Considerations

- Trading is disabled by default and must be enabled by the owner
- Tax rates are limited to 10% maximum to prevent malicious settings
- Only owner can change tax rates or enable/disable trading
- Liquidity provision requires accumulated taxes to reach threshold
- Proper validation checks on all external calls

## Testing

Run the full test suite:
```bash
npx hardhat test
```

## Front-end
Integrated with [Frontend end project](https://github.com/Bruceman-Ju/meme-frontend) to test the contract. 