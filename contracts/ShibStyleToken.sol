// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

import "hardhat/console.sol";

contract ShibStyleToken is ERC20, Ownable {
    // tax parameters
    uint256 public taxRate;
    address public lpAddress;

    // trade limit parameters
    uint256 public maxTradeAmount;
    uint256 public dailyTradeLimit;
    mapping(address => uint256) public lastTradeDay;
    mapping(address => uint256) public dailyTradeTimes;

    constructor(
        string memory name,
        string memory symbol,
        uint256 initialSupply,
        uint256 _taxRate,
        address _lpAddress,
        uint256 _maxTradeAmount,
        uint256 _dailyTradeLimit
    ) ERC20(name, symbol) Ownable(msg.sender) {
        _mint(msg.sender, initialSupply * 10 ** decimals());
        taxRate = _taxRate;
        lpAddress = _lpAddress;
        maxTradeAmount = _maxTradeAmount;
        dailyTradeLimit = _dailyTradeLimit;
    }

    function _update(address from, address to, uint256 amount) internal override {

        // Only for normal transfer action except mint and burn
        if (from != address(0) && to != address(0)) {

            if (amount > maxTradeAmount) revert TradeAmountLimitExceeded();

            _updateDailyTradeTime(from);

            uint256 taxAmount = (amount * taxRate) / 10000;

            unchecked {
                uint256 realAmount = amount - taxAmount;
                super._update(from, lpAddress, taxAmount);
                super._update(from, to, realAmount);
            }

            emit TaxCharged(from, taxAmount);
        }else {
            super._update(from, to, amount);
        }
    }

    function _updateDailyTradeTime(address account) internal {

        uint256 currentDay = block.timestamp / 1 days;

        if (lastTradeDay[account] != currentDay) {
            dailyTradeTimes[account] = 1;
            lastTradeDay[account] = currentDay;
        }else{
            if(dailyTradeTimes[account] >= dailyTradeLimit) revert DailyTradeLimitExceeded();
            unchecked {
                dailyTradeTimes[account] += 1;
            }
        }
    }

    // todo: 调用 uniswap 官网 API 添加流动性
    // 用户 -> ShibStyleToken -> LP

    function setTaxRate(uint256 _taxRateBps) external onlyOwner {
        require(_taxRateBps <= 1000, "ShibStyleToken: tax rate too high (max 10%)");
        taxRate = _taxRateBps;
    }

    function setLPAddress(address _lpAddress) external onlyOwner {
        require(_lpAddress != address(0), "ShibStyleToken: LP Address cannot be zero address");
        lpAddress = _lpAddress;
    }

    function setMaxTransferAmount(uint256 _maxTransferAmount) external onlyOwner {
        maxTradeAmount = _maxTransferAmount;
    }

    function setDailyTransferLimit(uint256 _dailyTransferLimit) external onlyOwner {
        dailyTradeLimit = _dailyTransferLimit;
    }

    event TaxCharged(address indexed from, uint256 taxAmount);

    error TradeAmountLimitExceeded();
    error DailyTradeLimitExceeded();
}