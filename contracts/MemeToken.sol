// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@chainlink/contracts/src/v0.8/automation/interfaces/AutomationCompatibleInterface.sol";
import "@uniswap/v2-core/contracts/interfaces/IUniswapV2Factory.sol";
import "@uniswap/v2-periphery/contracts/interfaces/IUniswapV2Router02.sol";

contract MemeToken is ERC20, Ownable, AutomationCompatibleInterface {

    // tax fee (300 -> 3%)
    uint256 public buyTaxFee = 300;
    uint256 public sellTaxFee = 300;
    uint256 public accumulatedLiquidity = 0;
    uint256 public liquidityThreshold = 1_000 * 1e18;
    uint256 public liquidityProcessMax = 10_000 * 1e18;

    // dependence address
    address public uniswapV2Router;
    address public uniswapV2Pair;
    address public WETH;

    // trade switch
    bool public tradingEnabled = false;

    mapping(address => bool) public performUpKeepers;

    event SwapAndAddLiquify(uint256 tokensSwapped, uint256 ethReceived, uint256 liquidity);

    constructor(address _router) ERC20("MemeToken", "MEME") Ownable() {
        uniswapV2Router = _router;
        IUniswapV2Router02 router = IUniswapV2Router02(_router);
        WETH = router.WETH();
        uniswapV2Pair = IUniswapV2Factory(router.factory()).createPair(address(this), WETH);

        performUpKeepers[msg.sender] = true;
        // mint initSupply meme token for liquidity add.
        _mint(msg.sender, 21_000_000 * 1e18);
    }

    function setPerformUpKeeper(address _keeper) public onlyOwner returns(bool) {
        require(_keeper != address(0),"Perform keeper can't be zero address");
        require(!performUpKeepers[_keeper], "Already added");
        performUpKeepers[_keeper] = true;
        return true;
    }

    // use chainlink automation for LP auto liquidity adding
    // Chainlink Automation check function
    function checkUpkeep(
        bytes calldata
    ) external view returns (bool upkeepNeeded, bytes memory performData){
        upkeepNeeded = accumulatedLiquidity > liquidityThreshold;
        return (upkeepNeeded, performData);
    }

    // Chainlink Automation perform function for liquidity provision
    // This function can be called for every address, which can be called by backend system.
    function performUpkeep(
        bytes calldata
    ) external{
        require(performUpKeepers[msg.sender], "Not authorized");
        uint256 accumulatedLiquidity_ = accumulatedLiquidity;
        require(accumulatedLiquidity_ > liquidityThreshold, "Not enough liquidity to add");
        uint256 liquidityProcessMax_ = liquidityProcessMax;
        uint256 amount = accumulatedLiquidity_ > liquidityProcessMax_
            ? liquidityProcessMax_
            : accumulatedLiquidity_;
        unchecked{
            accumulatedLiquidity -= amount;
        }
        require(amount <= balanceOf(address(this)), "Swap amount must be less than balance");
        _swapAndLiquify(amount);
    }

    // owner calling to open trade
    function enableTrading() external onlyOwner {
        tradingEnabled = true;
    }

    // owner set tax fee
    function setTaxFees(uint256 _buyTax, uint256 _sellTax) external onlyOwner {
        require(_buyTax <= 1000 && _sellTax <= 1000, "Tax too high");
        buyTaxFee = _buyTax;
        sellTaxFee = _sellTax;
    }

    function transfer(address to, uint256 value) public virtual override returns (bool){
        return _customTransfer(msg.sender, to, value);
    }

    function transferFrom(address from, address to, uint256 value) public virtual override returns(bool) {
        address spender = _msgSender();
        _spendAllowance(from, spender, value);
        return _customTransfer(from, to, value);
    }

    // custom transfer
    // 1. tax for uniswap buy and sell
    // 2. tax free for normal transfer
    // 2. tax free for liquidity provision
    function _customTransfer(
        address from,
        address to,
        uint256 amount
    ) internal returns (bool) {
        require(amount > 0, "ERC20: transfer amount must be greater than zero");

        address owner_ = owner();
        address uniswapV2Pair_ = uniswapV2Pair;
        address this_ = address(this);
        bool tradingEnabled_ = tradingEnabled;

        if (!tradingEnabled_) {
            require(from == owner_ || to == owner_, "Trading not enabled yet");
        }

        bool takeFee = true;

        // tax free for auto adding liquidity by chainlink calling from this to pair contract
        if (from == this_ || to == this_) {
            takeFee = false;
        }
        // tax from for init adding liquidity from this contract to pair contract
        else if (from == owner_ && to == uniswapV2Pair_ && !tradingEnabled_) {
            takeFee = false;
        }
        // tax free for normal transfer from EOA to the other EOA
        else if (from != uniswapV2Pair_ && to != uniswapV2Pair_) {
            takeFee = false;
        }

        if (takeFee) {
            uint256 taxFee = from == uniswapV2Pair_ ? buyTaxFee : sellTaxFee;
            uint256 taxAmount = amount * taxFee / 10000;
            uint256 amountAfterTax = amount - taxAmount;

            super._transfer(from, this_, taxAmount);
            super._transfer(from, to, amountAfterTax);

            accumulatedLiquidity = accumulatedLiquidity + taxAmount;
        } else {
            super._transfer(from, to, amount);
        }
        return true;
    }

    // swap half taxed meme to ETH and add liquidity with swaped ETH with the other half taxed meme
    function _swapAndLiquify(uint256 tokenAmount) private {
        uint256 half = tokenAmount / 2;
        uint256 otherHalf = tokenAmount - half;

        address thisAddr_ = address(this);
        address uniswapV2Router_ = address(uniswapV2Router);

        _approve(thisAddr_, uniswapV2Router_, otherHalf);

        address[] memory path = new address[](2);
        path[0] = thisAddr_;
        path[1] = WETH;

        uint256 ethBalanceBefore = thisAddr_.balance;

        IUniswapV2Router02(uniswapV2Router_).swapExactTokensForETH(
            half,
            0,
            path,
            thisAddr_,
            block.timestamp + 300
        );
        uint256 swapedETH = thisAddr_.balance - ethBalanceBefore;

        _approve(thisAddr_, uniswapV2Router_, otherHalf);

        IUniswapV2Router02(uniswapV2Router_).addLiquidityETH{value: swapedETH}(
            thisAddr_,
            otherHalf,
            0,
            0,
            thisAddr_,
            block.timestamp + 300
        );

        emit SwapAndAddLiquify(half, swapedETH, otherHalf);
    }

    receive() external payable {}
}