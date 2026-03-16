const { ethers } = require("hardhat");
require("dotenv").config();
const { exec } = require("child_process");
const util = require("util");
const execPromise = util.promisify(exec);

async function main() {
    const [deployer] = await ethers.getSigners();
    console.log("Deploying with:", deployer.address);

    // sepolia router address 0xC532a74256D3Db42D0Bf7a0400fEFDbad7694008
    // mainnet router address 0x7a250d5630B4cF539739dF2C5dAcb4c659F2488D
    const UNISWAP_ROUTER = process.env.UNISWAP_ROUTER_ADDRESS;
    console.log("UNISWAP_ROUTER:", UNISWAP_ROUTER);

    const MemeToken = await ethers.getContractFactory("MemeToken");
    const meme = await MemeToken.connect(deployer).deploy(UNISWAP_ROUTER);
    await meme.waitForDeployment();
    const memeAddress = await meme.getAddress();

    console.log("MemeToken deployed to:", memeAddress);

    // approve amount of meme token to Router to add liquidity
    const amount = await meme.balanceOf(deployer.address);
    const approveTx = await meme.connect(deployer).approve(UNISWAP_ROUTER, amount);
    await approveTx.wait();

    const ethValue = "0.01";

    console.log("Add init liquidity: 2100w Meme token paired with "+ethValue+" ETH")
    // add init liquidity with ETH
    const router = await ethers.getContractAt("IUniswapV2Router02", UNISWAP_ROUTER);
    const tx = await router.connect(deployer).addLiquidityETH(
        await meme.getAddress(),
        amount,
        0,
        0,
        deployer.address,
        Math.floor(Date.now() / 1000) + 600,
        { value: ethers.parseEther(ethValue) }
    );
    await tx.wait();
    console.log("Liquidity added!");

    // owner open trade
    await meme.connect(deployer).enableTrading();
    console.log("Trading enabled!");

    console.log("\n🎉 Deployment and setup complete!");
    console.log("🔗 View on Etherscan:", `https://etherscan.io/address/${memeAddress}`);
}

main().catch(console.error);