import { network } from "hardhat";
const { ethers } = await network.connect();

async function main() {
    console.log("Start to deploy ShibStyleToken...");
    console.log("------------------------------");

    // deploy address
    const [deployer] = await ethers.getSigners();
    console.log("Deploy address", deployer.address);

    // constructor parameters of contract
    const tokenName = "ShibStyleToken";
    const tokenSymbol = "SST";
    const initialSupply = ethers.parseEther("1000000");
    const taxRate = 300;
    const lpAddress = deployer.address;
    const maxTradeAmount = ethers.parseEther("10000");
    const dailyTradeLimit = 10;

    console.log("Parameters to deploy:");
    console.log("Token name:", tokenName);
    console.log("Token symbol:", tokenSymbol);
    console.log("Token initial supply:", initialSupply.toString());
    console.log("Token tax rate:", taxRate, "Base point (", taxRate/100, "%)");
    console.log("Token tax storage address", lpAddress);
    console.log("Token max transfer amount per time", maxTradeAmount.toString());
    console.log("Token max transfer amount per day", dailyTradeLimit);
    console.log("------------------------------");

    // deploy contract
    const ShibStyleToken = await ethers.getContractFactory("ShibStyleToken");
    const token = await ShibStyleToken.deploy(
        tokenName,
        tokenSymbol,
        initialSupply,
        taxRate,
        lpAddress,
        maxTradeAmount,
        dailyTradeLimit
    );

    await token.waitForDeployment();
    const tokenAddress = await token.getAddress();

    console.log("ShibStyleToken deployed successfully!");
    console.log("Token address:", tokenAddress);
    console.log("------------------------------");

    return tokenAddress;
}

// 错误处理
main().catch((error) => {
    console.error("Deploy error:", error);
    process.exitCode = 1;
});