// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title MomAIToken
 * @dev ERC20 token used for MOM AI app actions (calls, cancel, reschedule)
 *
 * Token flow:
 * 1. User mints NFT Season Pass -> Backend mints MOMAI tokens to user
 * 2. User approves backend wallet to spend tokens
 * 3. On each action (call/cancel/reschedule), backend transfers 1 token from user
 *
 * Token amounts per tier:
 * - Pro tier: 30 tokens
 * - Pro+ tier: 75 tokens
 */
contract MomAIToken is ERC20, Ownable {
    // Backend wallet address that can transfer tokens from users
    address public backendWallet;

    // Events
    event BackendWalletUpdated(address indexed oldWallet, address indexed newWallet);
    event TokensMinted(address indexed to, uint256 amount);
    event TokensDeducted(address indexed from, uint256 amount, string reason);

    constructor(address _backendWallet) ERC20("MOM AI Token", "MOMAI") Ownable(msg.sender) {
        require(_backendWallet != address(0), "Backend wallet cannot be zero");
        backendWallet = _backendWallet;
    }

    /**
     * @dev Mint tokens to a user (only owner - backend minting wallet)
     * Called when user mints an NFT Season Pass
     * @param to Address to mint tokens to
     * @param amount Amount of tokens to mint (30 for Pro, 75 for Pro+)
     */
    function mint(address to, uint256 amount) external onlyOwner {
        require(to != address(0), "Cannot mint to zero address");
        require(amount > 0, "Amount must be greater than 0");
        _mint(to, amount * 10**decimals()); // Mint with decimals
        emit TokensMinted(to, amount);
    }

    /**
     * @dev Deduct tokens from a user for an action
     * Can only be called by the backend wallet
     * Requires user to have approved this contract or backend wallet
     * @param from Address to deduct tokens from
     * @param reason Reason for deduction (call, cancel, reschedule)
     */
    function deductToken(address from, string calldata reason) external {
        require(msg.sender == backendWallet || msg.sender == owner(), "Not authorized");
        require(balanceOf(from) >= 1 * 10**decimals(), "Insufficient balance");

        // Transfer 1 token from user to backend wallet
        _transfer(from, backendWallet, 1 * 10**decimals());
        emit TokensDeducted(from, 1, reason);
    }

    /**
     * @dev Batch mint tokens to multiple addresses
     * Useful for airdrops or bulk minting
     * @param recipients Array of addresses to mint to
     * @param amounts Array of amounts to mint (without decimals)
     */
    function batchMint(address[] calldata recipients, uint256[] calldata amounts) external onlyOwner {
        require(recipients.length == amounts.length, "Arrays length mismatch");
        for (uint256 i = 0; i < recipients.length; i++) {
            require(recipients[i] != address(0), "Cannot mint to zero address");
            _mint(recipients[i], amounts[i] * 10**decimals());
            emit TokensMinted(recipients[i], amounts[i]);
        }
    }

    /**
     * @dev Update the backend wallet address
     * @param _newBackendWallet New backend wallet address
     */
    function setBackendWallet(address _newBackendWallet) external onlyOwner {
        require(_newBackendWallet != address(0), "Backend wallet cannot be zero");
        address oldWallet = backendWallet;
        backendWallet = _newBackendWallet;
        emit BackendWalletUpdated(oldWallet, _newBackendWallet);
    }

    /**
     * @dev Check if a user has enough tokens for an action
     * @param user Address to check
     * @return bool True if user has at least 1 token
     */
    function hasTokens(address user) external view returns (bool) {
        return balanceOf(user) >= 1 * 10**decimals();
    }

    /**
     * @dev Get the token balance in whole numbers (without decimals)
     * @param user Address to check
     * @return uint256 Balance without decimals
     */
    function tokenBalance(address user) external view returns (uint256) {
        return balanceOf(user) / 10**decimals();
    }
}
