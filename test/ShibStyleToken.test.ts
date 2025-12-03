import { expect } from "chai";
import { network} from "hardhat";
import type { ShibStyleToken } from "../types/ethers-contracts/index.js";
const {ethers,networkHelpers} = await network.connect();

describe("ShibStyleToken tests",function (){
    let token: ShibStyleToken;
    let owner: any;
    let addr1: any;
    let addr2: any;
    let addr3: any;
    let name: string = "ShibStyleToken";
    let symbol: string = "SST";
    let initialSupply: bigint = ethers.parseEther("1000000");
    let taxRate: number = 300;
    let maxTradeAmount: bigint = ethers.parseEther("1000");
    let dailyTradeLimit: number = 100;

    beforeEach(async function () {
        [owner, addr1, addr2,addr3] = await ethers.getSigners();
        token = await ethers.deployContract("ShibStyleToken", [
            name,
            symbol,
            initialSupply,
            taxRate,
            owner.address,
            maxTradeAmount,
            dailyTradeLimit
        ]);

        // deposit 1000 * 10 ** 18 token to addr1 to run following tests
        await token.transfer(addr1, maxTradeAmount);
        await token.transfer(addr1,maxTradeAmount);

    });
    describe("ShibStyleToken deploy tests", function () {
        it("Should contract parameters set correctly", async function () {
            expect(await token.name()).to.equal(name);
            expect(await token.symbol()).to.equal(symbol);
            expect(await token.totalSupply()).to.equal(initialSupply * BigInt(10) ** BigInt(18));
            expect(await token.taxRate()).to.equal(taxRate);
            expect(await token.lpAddress()).to.equal(owner.address);
            expect(await token.maxTradeAmount()).to.equal(maxTradeAmount);
            expect(await token.dailyTradeLimit()).to.equal(dailyTradeLimit);
        });
    });

    describe("Test trade functions", function () {

        it("Should charge tax correctly on transfer", async function () {

            const transferAmount = ethers.parseEther("100");
            const taxAmount = transferAmount * BigInt(taxRate) / 10000n; // 税费
            const realAmount = transferAmount - taxAmount;

            const initLpBalance = await token.balanceOf(owner);
            const initialAddr2Balance = await token.balanceOf(addr2);

            // 使用 addr1 进行转账
            await token.connect(addr1).transfer(addr2, transferAmount);

            expect(await token.balanceOf(addr2)).to.equal(initialAddr2Balance + realAmount);
            expect(await token.balanceOf(owner)).to.equal(initLpBalance + taxAmount);
        });

        it("Should TaxCharged event emitted", async function () {

            const transferAmount = ethers.parseEther("50");
            const taxAmount = transferAmount * BigInt(taxRate) / 10000n;

            await expect(token.connect(addr1).transfer(addr2, transferAmount))
                .to.emit(token, "TaxCharged")
                .withArgs(addr1, taxAmount);
        });

        it("Should no tax charged when tax rate is 0", async function () {

            await token.setTaxRate(0);

            const transferAmount = ethers.parseEther("100");
            const initLpBalance = await token.balanceOf(owner.address);

            await token.connect(addr1).transfer(addr2.address, transferAmount);

            expect(await token.balanceOf(owner.address)).to.equal(initLpBalance);
        });

        it("Should reject transfer when amount exceeds limit", async function () {

            const excessiveAmount = maxTradeAmount + 1n;

            await expect(
                token.connect(addr1).transfer(addr2.address, excessiveAmount)
            ).revertedWithCustomError(token,"TradeAmountLimitExceeded")
        });

        it("Should transfer succeed when amount is equal to max limit", async function () {

            const taxAmount = maxTradeAmount * BigInt(taxRate) / 10000n;
            const realAmount = maxTradeAmount - taxAmount;

            const initialAddr2Balance = await token.balanceOf(addr2);
            const initLpBalance = await token.balanceOf(owner);

            // 使用 addr1 进行转账
            await token.connect(addr1).transfer(addr2, maxTradeAmount);

            expect(await token.balanceOf(addr2)).to.equal(initialAddr2Balance + realAmount);
            expect(await token.balanceOf(owner)).to.equal(initLpBalance + taxAmount);
        });

        it("Should failed when daily trade limit exceeded", async function () {

            const smallAmount = ethers.parseEther("1");

            for (let i = 0; i < dailyTradeLimit; i++) {
                await token.connect(addr1).transfer(addr2.address, smallAmount);
            }

            await expect(
                token.connect(addr1).transfer(addr2.address, smallAmount)
            ).revertedWithCustomError(token,"DailyTradeLimitExceeded");
        });

        it("Should reset daily trade times after 24 hours", async function () {

            const smallAmount = ethers.parseEther("1");

            for (let i = 0; i < dailyTradeLimit; i++) {
                await token.connect(addr1).transfer(addr2.address, smallAmount);
            }

            await networkHelpers.time.increase(24 * 60 * 60); // 增加1天

            await token.connect(addr1).transfer(addr2.address, smallAmount)

            // 检查交易次数已重置
            expect(await token.dailyTradeTimes(addr1.address)).to.equal(1);
        });

        it("Should set trade times for different addresses correctly", async function () {

            const smallAmount = ethers.parseEther("1");

            // addr1 进行一些交易
            await token.connect(addr1).transfer(addr2.address, smallAmount);
            await token.connect(addr1).transfer(addr2.address, smallAmount);

            // addr2 进行一些交易
            await token.connect(addr2).transfer(addr3.address, smallAmount);

            expect(await token.dailyTradeTimes(addr1.address)).to.equal(2);
            expect(await token.dailyTradeTimes(addr2.address)).to.equal(1);
        });
    });

    describe("Test Admin functions", function () {

        it("Should only owner can set tax rate", async function () {

            const newTaxRate = 300; // 3%

            await expect(
                token.connect(addr1).setTaxRate(newTaxRate))
                .revertedWithCustomError(token,"OwnableUnauthorizedAccount");

            await token.setTaxRate(newTaxRate);
            expect(await token.taxRate()).to.equal(newTaxRate);
        });

        it("Should failed to set tax rate when tax rate is more then 10%", async function () {

            const excessiveTaxRate = 1001; // 10.01%

            await expect(
                token.setTaxRate(excessiveTaxRate)
            ).to.be.revertedWith("ShibStyleToken: tax rate too high (max 10%)");
        });

        it("Should only owner can set LP address", async function () {

            await expect(
                token.connect(addr1).setLPAddress(addr2.address)
            ).revertedWithCustomError(token,"OwnableUnauthorizedAccount");

            await token.setLPAddress(addr2.address);

            expect(await token.lpAddress()).to.equal(addr2.address);
        });

        it("Should failed to set LP address when LP address is zero address", async function () {

            await expect(
                token.setLPAddress(ethers.ZeroAddress)
            ).to.be.revertedWith("ShibStyleToken: LP Address cannot be zero address");
        });

        it("Should only owner can set trade limit parameters", async function () {

            const newMaxTradeLimit = ethers.parseEther("5000");
            const newDailyTradeLimit = 5;

            await expect(
                token.connect(addr1).setMaxTransferAmount(newMaxTradeLimit)
            ).revertedWithCustomError(token,"OwnableUnauthorizedAccount");

            await expect(
                token.connect(addr1).setDailyTransferLimit(newDailyTradeLimit)
            ).revertedWithCustomError(token,"OwnableUnauthorizedAccount");

            await token.setMaxTransferAmount(newMaxTradeLimit);
            await token.setDailyTransferLimit(newDailyTradeLimit);

            expect(await token.maxTradeAmount()).to.equal(newMaxTradeLimit);
            expect(await token.dailyTradeLimit()).to.equal(newDailyTradeLimit);
        });
    });

    describe("Test edge cases", function () {

        it("Should failed to transfer to zero address", async function () {

            await expect(
                token.connect(addr1).transfer(ethers.ZeroAddress, ethers.parseEther("10"))
            ).revertedWithCustomError(token,"ERC20InvalidReceiver");
        });

        it("Should failed to transfer when balance is insufficient", async function () {

            await token.connect(addr1).transfer(addr2,ethers.parseEther("1"));

            await expect(
                token.connect(addr2).transfer(addr3.address, ethers.parseEther("3"))
            ).revertedWithCustomError(token,"ERC20InsufficientBalance");
        });

        it("Should transfer successfully when transfer amount is 0", async function () {
            let balanceOfAddr3 = await token.balanceOf(addr3.address);
            await token.connect(addr1).transfer(addr3.address, balanceOfAddr3);
            expect(await token.balanceOf(addr3.address)).to.equal(balanceOfAddr3);
        });
    });

    describe("Test optimize gas ", function () {
        it("Print gas used for transfer", async function () {

            const transferAmount = ethers.parseEther("100");
            const transactionResponse = await token.connect(addr1).transfer(addr2.address, transferAmount);
            const receipt = await transactionResponse.wait();

            console.log(`Gas used for transfer: ${receipt?.gasUsed.toString()}`);

            expect(receipt?.gasUsed).to.be.lessThan(200000n);
        });
    });
});