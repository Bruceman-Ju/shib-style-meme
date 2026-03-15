// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "../MemeToken.sol";

contract MemeTokenTestHelper is MemeToken {

    constructor(address _router) MemeToken(_router) {
    }

    function setAccumulatedLiquidityForTest(uint256 _accumulatedLiquidity) onlyOwner public {
        accumulatedLiquidity = _accumulatedLiquidity;
    }

}