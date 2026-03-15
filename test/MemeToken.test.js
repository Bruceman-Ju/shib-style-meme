const {expect} = require("chai");
const {ethers } = require("hardhat");

describe("Meme Token tests", function () {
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

    describe("Deployment", function () {
        it("Should set correct initial values", async function () {
            expect(await memeToken.name()).to.equal("MemeToken");
            expect(await memeToken.symbol()).to.equal("MEME");
            expect(await memeToken.totalSupply()).to.equal(ethers.parseEther("21000000"));
            expect(await memeToken.owner()).to.equal(owner.address);
            expect(await memeToken.uniswapV2Router()).to.equal(await uniswapV2Router.getAddress());
            expect(await memeToken.WETH()).to.equal(await weth.getAddress());
            expect(await memeToken.tradingEnabled()).to.be.false;
        });

        it("Should create Uniswap pair", async function () {
            const pairAddress = await memeToken.uniswapV2Pair();
            expect(pairAddress).to.not.equal(ethers.ZeroAddress);
        });
    });

    describe("Trading Control", function () {
        it("Non-owner cannot transfer before trading enabled (except to/from owner)", async function () {
            await expect(
                memeToken.connect(addr1).transfer(addr2.address, 100)
            ).to.be.revertedWith("Trading not enabled yet");

            // Owner can send
            await expect(memeToken.transfer(addr1.address, 100)).to.not.be.reverted;
            // Owner can receive
            await expect(memeToken.connect(addr1).transfer(owner.address, 100)).to.not.be.reverted;
        });

        it("Owner can enable trade", async function () {
            await memeToken.enableTrading();
            expect(await memeToken.tradingEnabled()).to.be.true;
        });

        it("Only owner can enable trading", async function () {
            await expect(memeToken.connect(addr1).enableTrading()).to.be.reverted;
        });

        it("Test setPerformUpKeeper can be called successfully", async function(){
           await memeToken.connect(owner).setPerformUpKeeper(addr1);
           expect(await memeToken.performUpKeepers(addr1)).to.be.true;
        });

        it("Test revert when not owner call setPerformUpKeeper",async function (){
           await expect(memeToken.connect(addr1).setPerformUpKeeper(addr2))
               .to.be.reverted;
        });

        it("Test setPerformUpKeeper reverted with string message Already added", async function(){
            await memeToken.connect(owner).setPerformUpKeeper(addr2);
            expect(await memeToken.performUpKeepers(addr2)).to.be.true;
            await expect(memeToken.connect(owner).setPerformUpKeeper(addr2))
                .to.be.revertedWith("Already added");
        });

        it("Test setPerformUpKeeper reverted with string message Perform keeper can't be zero address", async function(){
            await expect(memeToken.connect(owner).setPerformUpKeeper(ethers.ZeroAddress))
                .to.be.revertedWith("Perform keeper can't be zero address");
        });
    });

    describe("Tax Logic", function () {
        beforeEach(async function () {
            await memeToken.enableTrading();
        });

        it("No tax on non-pair transfers", async function () {
            const balanceBefore = await memeToken.balanceOf(addr2.address);
            await memeToken.connect(addr1).transfer(addr2.address, 1000);
            const balanceAfter = await memeToken.balanceOf(addr2.address);
            expect(balanceAfter - balanceBefore).to.equal(1000n);
        });

        it("Revert when transfer amount not more than 0",async function(){
            await expect(memeToken.connect(addr1).transfer(addr1.address, 0))
                .revertedWith("ERC20: transfer amount must be greater than zero");
        });

        it("No tax when receiver is MemeToken address",async function(){
            const accumulatedLiquidityBefore = await memeToken.accumulatedLiquidity();

            await memeToken.connect(addr1).transfer(await memeToken.getAddress(), 1000);

            const accumulatedLiquidityAfter = await memeToken.accumulatedLiquidity();

            expect(accumulatedLiquidityAfter).to.be.equal(accumulatedLiquidityBefore);
        });

        it("Apply buy tax when buying from pair", async function () {

            const pair = await memeToken.uniswapV2Pair();
            const amount = ethers.parseEther("1000");
            const buyTax = await memeToken.buyTaxFee();
            const tax = amount * buyTax / 10000n;
            const amountAfterTax = amount - tax;

            const accumulatedLiquidityBefore = await memeToken.accumulatedLiquidity();
            const balanceAddr1Before = await memeToken.balanceOf(addr1);
            const balancePairBefore = await memeToken.balanceOf(pair);

            const tx =await uniswapV2Router.connect(addr1).swapETHForExactTokens(
                amount,
                [await weth.getAddress(), await memeToken.getAddress()],
                addr1.address,
                Math.floor(Date.now() / 1000) + 600,
                {value: ethers.parseEther("10")});

            const accumulatedLiquidityAfter = await memeToken.accumulatedLiquidity();
            const balanceAddr1After = await memeToken.balanceOf(addr1);
            const balancePairAfter = await memeToken.balanceOf(pair);

            expect(accumulatedLiquidityAfter - accumulatedLiquidityBefore).to.equal(tax);
            expect(balanceAddr1After - balanceAddr1Before).to.equal(amountAfterTax);
            expect(balancePairBefore - balancePairAfter).to.be.equal(amount);
        });

        it("Apply sell tax when selling to pair", async function () {
            const pair = await memeToken.uniswapV2Pair();
            const amount = ethers.parseEther("100");
            const buyTax = await memeToken.buyTaxFee();
            const tax = amount * buyTax / 10000n;
            const amountAfterTax = amount - tax;

            const balanceAddr1Before = await memeToken.balanceOf(addr1);
            const accumulatedLiquidityBefore = await memeToken.balanceOf(memeToken.getAddress());
            const balancePairBefore = await memeToken.balanceOf(pair);

            await memeToken.connect(addr1).approve(await uniswapV2Router.getAddress(), amount);

            const tx = await uniswapV2Router.connect(addr1).swapExactTokensForETHSupportingFeeOnTransferTokens(
                amount,
                0,
                [await memeToken.getAddress(), await weth.getAddress()],
                addr1.address,
                Math.floor(Date.now() / 1000) + 600
            );
            await tx.wait();

            const accumulatedLiquidityAfter = await memeToken.balanceOf(memeToken.getAddress());
            const balanceAddr1After = await memeToken.balanceOf(addr1);
            const balancePairAfter = await memeToken.balanceOf(pair);

            expect(accumulatedLiquidityAfter - accumulatedLiquidityBefore).to.equal(tax);
            expect(balanceAddr1Before - balanceAddr1After).to.equal(amount);
            expect(balancePairAfter - balancePairBefore).to.be.equal(amountAfterTax);
        });

        it("Revert when expected liquidity less than balance of meme token on calling performUpkeep to add liquidity", async function () {
            // 1. buy to make accumulated liquidity >= liquidityThreshold
            const amount = ethers.parseEther("40000");
            await uniswapV2Router.connect(addr1).swapETHForExactTokens(
                amount,
                [await weth.getAddress(), await memeToken.getAddress()],
                addr1.address,
                Math.floor(Date.now() / 1000) + 600,
                {value: ethers.parseEther("10")});


            const tx = await memeToken.setAccumulatedLiquidityForTest(ethers.parseEther("20000"));
            await tx.wait();

            // 2. call performUpkeep
            await expect(memeToken.performUpkeep("0x")).to.be.revertedWith("Swap amount must be less than balance");
        });

        it("Update tax fees with owner", async function () {
            await memeToken.setTaxFees(500, 600);
            expect(await memeToken.buyTaxFee()).to.equal(500);
            expect(await memeToken.sellTaxFee()).to.equal(600);
        });

        it("Cannot set tax > 1000", async function () {
            await expect(memeToken.setTaxFees(1001, 500)).to.be.revertedWith("Tax too high");
            await expect(memeToken.setTaxFees(500, 1001)).to.be.revertedWith("Tax too high");
        });

        it("Only owner can set tax", async function () {
            await expect(memeToken.connect(addr1).setTaxFees(100, 100)).to.be.reverted;
        });
    });

    describe("Liquidity Accumulation & Swap", function () {
        beforeEach(async function () {
            await memeToken.enableTrading();
        });

        it("Accumulates tax into accumulatedLiquidity", async function () {
            const pair = await memeToken.uniswapV2Pair();
            const amount = ethers.parseEther("1000");
            const tax = amount * 300n / 10000n;

            await memeToken.connect(addr1).transfer(pair, amount); // sell → tax collected

            expect(await memeToken.accumulatedLiquidity()).to.equal(tax);
        });

        it("performUpkeep reverts if below threshold", async function () {
            await expect(memeToken.performUpkeep("0x")).to.be.revertedWith("Not enough liquidity to add");
        });

        it("Call performUpkeep reverted with Not authorized",async function(){
            await expect(memeToken.connect(addr1).performUpkeep("0x")).to.be.revertedWith("Not authorized");
        });

        it("checkUpkeep returns correct boolean", async function () {
            const pair = await memeToken.uniswapV2Pair();
            let {upkeepNeeded} = await memeToken.checkUpkeep("0x");
            expect(upkeepNeeded).to.be.false;

            await memeToken.connect(owner).transfer(pair, ethers.parseEther("700000"));

            ({upkeepNeeded} = await memeToken.checkUpkeep("0x"));
            expect(upkeepNeeded).to.be.true;
        });

        it("Call performUpkeep to add liquidity", async function () {
            const accumulatedLiquidityBefore = await memeToken.accumulatedLiquidity();
            const liquidityMax = await memeToken.liquidityProcessMax();

            const amount = ethers.parseEther("40000");
            // 1. buy to make accumulated liquidity >= liquidityThreshold
            const tx = await uniswapV2Router.connect(addr1).swapETHForExactTokens(
                amount,
                [await weth.getAddress(), await memeToken.getAddress()],
                addr1.address,
                Math.floor(Date.now() / 1000) + 600,
                {value: ethers.parseEther("10")});
            await tx.wait();
            const accumulatedLiquidityAfter = await memeToken.accumulatedLiquidity();
            const liquidity = accumulatedLiquidityAfter > liquidityMax ? liquidityMax : accumulatedLiquidityAfter;
            // console.log("accumulatedLiquidity:", accumulatedLiquidityAfter);
            // 2. call performUpkeep
            expect(await memeToken.connect(owner).performUpkeep("0x")).to.emit(memeToken, "SwapAndAddLiquify");
            // 3. check accumulated liquidity of contract
            expect(accumulatedLiquidityAfter - accumulatedLiquidityBefore).to.be.equal(liquidity);
        });

        it("Can call performUpkeep manually (not just automation)", async function () {
            const pair = await memeToken.uniswapV2Pair();
            await memeToken.connect(owner).transfer(pair, ethers.parseEther("700000"));
            await expect(memeToken.performUpkeep("0x")).to.not.be.reverted;
        });
    });

    describe("Receive ETH", function () {
        it("Contract can receive ETH", async function () {
            const tx = {
                to: await memeToken.getAddress(),
                value: ethers.parseEther("1"),
            };
            await owner.sendTransaction(tx);
            expect(await ethers.provider.getBalance(await memeToken.getAddress())).to.equal(ethers.parseEther("1"));
        });
    });

    describe("TransferFrom", function () {
        beforeEach(async function () {
            await memeToken.enableTrading();
        });

        it("Works with allowance and applies tax", async function () {
            const pair = await memeToken.uniswapV2Pair();
            const amount = ethers.parseEther("500");
            const sellTaxFee = await memeToken.sellTaxFee();
            const tax = amount * sellTaxFee / 10000n;

            // addr1 approves owner to spend
            await memeToken.connect(addr1).approve(owner.address, amount);

            // owner transfers from addr1 to pair → sell tax
            await memeToken.transferFrom(addr1.address, pair, amount);

            const contractBalance = await memeToken.balanceOf(await memeToken.getAddress());
            expect(contractBalance).to.equal(tax);
        });
    });
});