// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/**
 * @title MockUSDT (USDT.BMW)
 * @dev Test USDT token for Fuji testnet only.
 * Anyone can mint — DO NOT use on mainnet.
 * 6 decimals to match real USDT.
 */
contract MockUSDT is ERC20 {
    uint8 private constant _DECIMALS = 6;

    constructor() ERC20("Test USDT BMW", "USDT.BMW") {}

    function decimals() public pure override returns (uint8) {
        return _DECIMALS;
    }

    /// @dev Anyone can mint test tokens (testnet only)
    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }
}
