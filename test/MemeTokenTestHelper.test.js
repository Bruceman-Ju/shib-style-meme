const {expect} = require("chai");
const {ethers } = require("hardhat");

describe("Only Meme Token child contracts source code tests", function () {
    let MemeToken, memeToken;
    let owner, addr1, addr2;
    let uniswapV2Factory, uniswapV2Router, weth;

    beforeEach(async function () {
        [owner, addr1, addr2] = await ethers.getSigners();

        // Deploy WETH
        const WETH = await ethers.getContractFactory("WETH9");
        weth = await WETH.deploy();
        await weth.waitForDeployment();

        // Deploy Uniswap V2 Factory
        const UniswapV2Factory = await ethers.getContractFactory("UniswapV2Factory");
        uniswapV2Factory = await UniswapV2Factory.deploy(owner.address);
        await uniswapV2Factory.waitForDeployment();

        // Deploy Uniswap V2 Router
        const UniswapV2Router = await ethers.getContractFactory("UniswapV2Router02");
        uniswapV2Router = await UniswapV2Router.deploy(
            await uniswapV2Factory.getAddress(),
            await weth.getAddress()
        );
        await uniswapV2Router.waitForDeployment();

        // Deploy MemeToken
        MemeToken = await ethers.getContractFactory("MemeTokenTestHelper");
        memeToken = await MemeToken.deploy(await uniswapV2Router.getAddress());
        await memeToken.waitForDeployment();

        // 示例：使用 Hardhat 获取 INIT_CODE_PAIR_HASH
        // const pairArtifact = await artifacts.readArtifact("UniswapV2Pair");
        // const initCodeHash = ethers.keccak256(pairArtifact.bytecode);
        // console.log("Correct INIT_CODE_PAIR_HASH:", initCodeHash);

        const liquidityAmount = ethers.parseEther("1000000");
        const wethAmount = ethers.parseEther("50");
        await memeToken.approve(await uniswapV2Router.getAddress(), liquidityAmount);
        const tx = await uniswapV2Router.connect(owner).addLiquidityETH(
            await memeToken.getAddress(),
            liquidityAmount,
            0,
            0,
            owner.address,
            Math.floor(Date.now() / 1000) + 600,
            {value: wethAmount}
        );
        await tx.wait();

        // Mint some tokens to addr1 and pair for testing
        await memeToken.connect(owner).transfer(addr1.address, ethers.parseEther("1000000"));
    });

    describe("Just for 100% coverage", function () {
        it("Should revert when not owner call setAccumulatedLiquidityForTest",async function (){
            await expect(memeToken.connect(addr2).setAccumulatedLiquidityForTest(ethers.parseEther("1")))
                .to.be.revertedWith("Ownable: caller is not the owner");
        });
    });
});