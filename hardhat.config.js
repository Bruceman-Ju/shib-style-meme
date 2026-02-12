require("@nomicfoundation/hardhat-toolbox");
require("dotenv").config();

const MAINNET_RPC_URL = process.env.MAINNET_RPC_URL
const SEPOLIA_RPC_URL = process.env.SEPOLIA_RPC_URL
const PRIVATE_KEY = process.env.PRIVATE_KEY;

module.exports = {
  solidity: {
    compilers: [
      {
        version: "0.8.28", // 主合约用的版本
        settings: {
          optimizer: {
            enabled: true,
            runs: 200,
          },
        },
      },
      {
        version: "0.6.6",
        settings: {
          optimizer: {
            enabled: true,
            runs: 200,
          },
        },
      },
      {
        version: "0.5.16",
        settings: {
          optimizer: {
            enabled: true,
            runs: 200,
          },
        },
      },
    ]
  },
  networks: {
    hardhat: {
      forking: {
        url: MAINNET_RPC_URL,
        enabled: process.env.FORK === "true",
      },
    },
    sepolia: {
      url: SEPOLIA_RPC_URL,
      accounts: [PRIVATE_KEY],
    },
  },
  etherscan: {
    apiKey: {
      sepolia: process.env.ETHERSCAN_API_KEY,
      mainnet: process.env.ETHERSCAN_API_KEY,
    },
  },
  paths: {
    sources: "./contracts",   // Solidity 合约源文件目录
    tests: "./test",          // 测试文件目录
    cache: "./cache",         // 编译器缓存目录
    artifacts: "./artifacts"  // 编译生成文件（如 ABI）目录
  },
  gasReporter: {
    enabled: false,  // 将 true 改为 false
    currency: 'USD',
    gasPrice: 21
  }
}