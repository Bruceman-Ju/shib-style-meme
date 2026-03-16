# MemeToken — 基于去中心化自动化的 Shib 风格税收代币

## 一、概述
本项目实现了一个 Shib 风格的 meme 代币，具备以下特性：

- **ERC20 代币标准**：实现标准 ERC20 代币接口
- **转账税收机制**：通过动态买入/卖出税生成流动性
- **自动流动性注入**：当累计税收达到阈值时，利用 Chainlink Automation 自动添加流动性
- **Uniswap V2 集成**：直接对接 Uniswap V2 实现交易与流动性提供
- **所有者控制功能**：支持配置税率、启用/禁用交易等

## 二、核心特性
### 1. 去中心化自动化（Chainlink Automation）替代中心化机器人

传统方案：依赖开发者自建服务器定时调用合约，存在单点故障、运维成本高、可信度低等问题。

本方案：使用 Chainlink Keepers 网络触发流动性注入，由多个独立节点共同保障执行，无需信任任何中心化服务，真正实现“代码即法律”。

优势：提升项目可信度，避免因服务器宕机导致流动性停滞，符合 Web3 “无需许可、抗审查”精神。

### 2. 精细化税收逻辑，兼顾公平与实用性

- 仅对 Uniswap 买卖交易收取税费（默认买/卖各 3%），普通用户间转账完全免税。 
- 初始流动性添加、合约自操作等关键场景自动豁免税收，防止误扣。 
- 所有者可动态调整税率（上限 10%），防止恶意配置。 
- 优势：既通过交易税持续积累流动性，又不损害正常用户体验，平衡激励与可用性。

### 3. 深度集成 Uniswap V2，开箱即用

- 合约部署时自动创建 MEME/WETH 交易对，无需手动操作。
- _swapAndLiquify 函数安全完成“代币→ETH 兑换 + 添加 LP”全流程，使用标准 Uniswap 接口，兼容性强。 
- 优势：降低用户参与门槛，确保项目上线即可交易，提升早期流动性深度。

### 4. 安全启动机制，防抢跑（Anti-Snipe）
- 默认禁用全网交易，仅允许所有者操作。 
- 所有者在添加初始流动性后，再手动调用 enableTrading() 开放交易。 
- 优势：有效防止机器人在流动性不足时抢跑砸盘，保护早期投资者。

### 100% 测试覆盖，保证可靠性
- 使用 Hardhat 框架编写完整测试套件，覆盖：
  - 所有税收场景（买、卖、转账、LP） 
  - Chainlink Upkeep 触发与授权 
  - 边界条件（零地址、余额不足、超额处理等）
- 无需 mock 核心逻辑，直接集成真实 Uniswap V2 合约进行端到端验证。

## 三、项目情况
### 1. 目录结构

```
meme-contract/
├── contracts/                        # 智能合约源代码
│   ├── MemeToken.sol                 # 核心业务合约代币代码
│   └── mock/                         # 测试用模拟合约
│       ├── MemeTokenTestHelper.sol
│       ├── MockChainlinkAutomation.sol
│       ├── MockUniswapV2Core.sol
│       └── MockUniswapV2Periphery.sol
├── mythril/                          # Mythril 静态审计
│   └── solc-json.json                # Mythril 开源审计工具配置文件
├── scripts/                          # 部署与工具脚本
│   └── deploy.js                     # 主部署脚本
├── test/                             # 测试文件
│   └── MemeToken.test.js             # 代币测试用例
│   └── MemeTokenTestHelper.test.js   # 代币测试用例
├── hardhat.config.js                 # Hardhat 配置文件
├── package.json                      # 项目依赖与脚本
└── README.md                         # 本文件
```

### 2. 前置要求

- Node.js（v22 或更高版本）
- npm 包管理器
- Hardhat 开发环境
- 用于部署的以太坊钱包（需持有测试网/主网 ETH）
- Alchemy 或 Infura 的 RPC URL

### 3. 运行步骤

1. 安装依赖：

```bash
npm install
```

2. 在项目根目录创建 `.env` 文件，填入以下变量：

```
MAINNET_RPC_URL=
SEPOLIA_RPC_URL=
PRIVATE_KEY=
ETHERSCAN_API_KEY=
# sepolia router address 0xC532a74256D3Db42D0Bf7a0400fEFDbad7694008
# mainnet router address 0x7a250d5630B4cF539739dF2C5dAcb4c659F2488D
UNISWAP_ROUTER_ADDRESS=
NETWORK=sepolia
```

3. 可用命令
编译合约

```bash
npx hardhat clean
npx hardhat compile
```

4. 运行测试

```bash
npx hardhat test
```

5. 覆盖测试

运行完整测试套件：

```bash
npx hardhat coverage
```
![img_1.png](coverage.png)

6. Fork 主网测试

```bash
# 在本地 Fork 主网并运行测试
FORK=true npx hardhat test

# 在 Fork 的主网上运行部署脚本
FORK=true npx hardhat run scripts/deploy.js
```

7. 部署到网络

```bash
# 部署到 Sepolia 测试网
npx hardhat run scripts/deploy.js --network sepolia

# 部署到本地 Hardhat 网络
npx hardhat run scripts/deploy.js --network localhost
```
部署后需手动调用 enableTrading() 开启交易，并在 keepers.chain.link 注册自动化任务。

### 4. 合约详情（MemeToken.sol）
主合约实现了以下功能：

- **初始供应量**：向部署者铸造 2100w 枚代币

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

### 5. 关于审计
合约通过 Mythril 进行静态审计，确保合约安全。

``` bash
python3 -m mythril analyze ./contracts/MemeToken.sol --solc-json ./mythril/solc-json.json
```
执行之后，结果如下：
![img.png](img.png)
## 前端集成
已与[前端项目](https://github.com/Bruceman-Ju/meme-frontend)集成，用于完整测试合约功能。