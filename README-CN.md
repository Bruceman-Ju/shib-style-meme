# Shib 风格 Meme 代币合约

一个功能完整的 meme 代币智能合约，具备自动流动性注入、动态税收机制，并集成 Uniswap V2 与 Chainlink Automation。

## 项目概述
本项目实现了一个 Shib 风格的 meme 代币，具备以下特性：

- **ERC20 代币标准**：实现标准 ERC20 代币接口
- **转账税收机制**：通过动态买入/卖出税生成流动性
- **自动流动性注入**：当累计税收达到阈值时，利用 Chainlink Automation 自动添加流动性
- **Uniswap V2 集成**：直接对接 Uniswap V2 实现交易与流动性提供
- **所有者控制功能**：支持配置税率、启用/禁用交易等

## 核心特性

- **买入/卖出税**：默认 3% 买入税 + 3% 卖出税（所有者可配置）
- **自动流动性**：累计税收达到阈值后自动兑换为流动性
- **交易控制**：所有者可在上线前启用或禁用交易
- **Chainlink Automation**：使用 Chainlink Automation 实现去中心化自动执行
- **安全性保障**：全程采用所有权控制和输入校验

## 目录结构

```
meme-contract/
├── contracts/                 # 智能合约源代码
│   ├── MemeToken.sol          # 主 meme 代币合约
│   └── mock/                  # 测试用模拟合约
│       ├── MockChainlinkAutomation.sol
│       ├── MockUniswapV2Core.sol
│       └── MockUniswapV2Periphery.sol
├── scripts/                   # 部署与工具脚本
│   └── deploy.js              # 主部署脚本
├── test/                      # 测试文件
│   └── MemeToken.test.js      # 代币测试用例
├── mythril/                   # Hardhat Ignition 部署模块
│   └── solc-json.json         # Mythril 开源审计工具配置文件
├── artifacts/                 # 编译后的合约产物
├── cache/                     # Hardhat 编译缓存
├── node_modules/              # NPM 依赖包
├── hardhat.config.js          # Hardhat 配置文件
├── package.json               # 项目依赖与脚本
└── README.md                  # 本文件
```

## 前置要求

- Node.js（v22 或更高版本）
- npm 包管理器
- Hardhat 开发环境
- 用于部署的以太坊钱包（需持有测试网/主网 ETH）
- Alchemy 或 Infura 的 RPC URL

## 安装步骤

1. 克隆仓库：

```bash
git clone <repository-url>
cd meme-contract
```

2. 安装依赖：

```bash
npm install
```

3. 在项目根目录创建 `.env` 文件，填入以下变量：

```
MAINNET_RPC_URL=your_mainnet_rpc_url
SEPOLIA_RPC_URL=your_sepolia_rpc_url
PRIVATE_KEY=your_wallet_private_key
ETHERSCAN_API_KEY=your_etherscan_api_key
```

4. 可用命令
编译合约

```bash
npx hardhat clean
npx hardhat compile
```

5. 运行测试

```bash
npx hardhat test
```

6. 部署到网络

```bash
# 部署到 Sepolia 测试网
npx hardhat run scripts/deploy.js --network sepolia

# 部署到本地 Hardhat 网络
npx hardhat run scripts/deploy.js --network localhost
```

7. 部署到 Fork 的主网

```bash
# 在本地 Fork 主网并运行测试
FORK=true npx hardhat test

# 在 Fork 的主网上运行部署脚本
FORK=true npx hardhat run scripts/deploy.js
```

8. 在 Etherscan 上验证合约

```bash
npx hardhat verify --network sepolia CONTRACT_ADDRESS "PARAMETER_VALUES"
```

9. 其他 Hardhat 命令

```bash
# 启动本地节点
npx hardhat node

# 清理缓存和产物
npx hardhat clean
```

## 合约详情（MemeToken.sol）
主合约实现了以下功能：

- **初始供应量**：向部署者铸造 1,000,000 枚代币

- 税收机制

  - 买入税：3%（最高可配置至 10%）
  - 卖出税：3%（最高可配置至 10%）

- **流动性阈值**：累计税收达 1,000 枚代币时触发自动流动性注入

- **单次最大处理量**：每次最多处理 10,000 枚代币用于流动性

关键函数

- `enableTrading()`：启用全网交易（仅所有者可调用）
- `setTaxFees(uint256 _buyTax, uint256 _sellTax)`：更新买入/卖出税率（仅所有者可调用）
- `checkUpkeep(bytes)`：Chainlink Automation 的检查函数
- `performUpkeep(bytes)`：Chainlink Automation 的执行函数，用于注入流动性
- `transfer(address, uint256)`：带税收逻辑的标准 ERC20 转账
- `transferFrom(address, address, uint256)`：带税收逻辑的标准 ERC20 授权转账

Chainlink Automation 集成
合约实现了 `AutomationCompatibleInterface` 接口，与 Chainlink Automation 协同工作：

- `checkUpkeep()`：当累计税收超过阈值时返回 true
- `performUpkeep()`：由 Chainlink Automation 触发，执行流动性注入逻辑

## 部署流程
部署脚本将完成以下操作：

1. 使用 Uniswap V2 Router 地址部署 MemeToken 合约
2. 授权 Router 合约使用代币以提供初始流动性
3. 向代币/ETH 交易对添加初始流动性
4. 启用全网交易

安全考量

- 默认禁用交易，必须由所有者手动启用
- 税率上限设为 10%，防止恶意设置
- 仅所有者可修改税率或启停交易
- 流动性注入需满足累计税收阈值
- 所有外部调用均包含严格的校验逻辑

## 测试
运行完整测试套件：

```bash
npx hardhat test
```
![img_1.png](coverage.png)
## 前端集成
已与[前端项目](https://github.com/Bruceman-Ju/meme-frontend)集成，用于完整测试合约功能。