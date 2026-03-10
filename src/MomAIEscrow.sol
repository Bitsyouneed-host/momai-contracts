// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title MomAIEscrow
 * @dev Escrow contract for MOMAI tokens during booking process
 *
 * Flow:
 * 1. User approves this contract to spend their MOMAI tokens
 * 2. Backend calls escrowToken() when booking starts - token moves from user to escrow
 * 3a. If booking succeeds: Backend calls releaseToTreasury() - token moves to treasury
 * 3b. If booking fails: Backend calls refundToUser() - token moves back to user
 *
 * Wallets:
 * - Owner: Can update settings, pause contract
 * - Backend Wallet: Can escrow, release, and refund tokens
 * - Treasury Wallet: Receives tokens from successful bookings
 */
contract MomAIEscrow is Ownable, ReentrancyGuard {
    using SafeERC20 for IERC20;

    // The MOMAI token contract
    IERC20 public immutable momaiToken;

    // Backend wallet that can manage escrows
    address public backendWallet;

    // Treasury wallet that receives tokens from successful bookings
    address public treasuryWallet;

    // Escrow tracking
    struct Escrow {
        address user;
        uint256 amount;
        uint256 createdAt;
        bool isActive;
    }

    // Mapping from booking ID to escrow details
    mapping(bytes32 => Escrow) public escrows;

    // Total tokens held in escrow
    uint256 public totalEscrowed;

    // Pause flag
    bool public paused;

    // Events
    event TokenEscrowed(bytes32 indexed bookingId, address indexed user, uint256 amount);
    event TokenRefunded(bytes32 indexed bookingId, address indexed user, uint256 amount);
    event TokenReleased(bytes32 indexed bookingId, address indexed user, uint256 amount, address treasury);
    event BackendWalletUpdated(address indexed oldWallet, address indexed newWallet);
    event TreasuryWalletUpdated(address indexed oldWallet, address indexed newWallet);
    event Paused(bool isPaused);

    // Errors
    error NotAuthorized();
    error ContractPaused();
    error EscrowNotFound();
    error EscrowAlreadyExists();
    error EscrowNotActive();
    error InvalidAddress();
    error InvalidAmount();
    error InsufficientBalance();
    error TransferFailed();

    modifier onlyBackend() {
        if (msg.sender != backendWallet && msg.sender != owner()) revert NotAuthorized();
        _;
    }

    modifier whenNotPaused() {
        if (paused) revert ContractPaused();
        _;
    }

    constructor(
        address _momaiToken,
        address _backendWallet,
        address _treasuryWallet
    ) Ownable(msg.sender) {
        if (_momaiToken == address(0)) revert InvalidAddress();
        if (_backendWallet == address(0)) revert InvalidAddress();
        if (_treasuryWallet == address(0)) revert InvalidAddress();

        momaiToken = IERC20(_momaiToken);
        backendWallet = _backendWallet;
        treasuryWallet = _treasuryWallet;
    }

    /**
     * @dev Escrow tokens from user for a booking
     * User must have approved this contract to spend their tokens
     * @param bookingId Unique booking identifier (MongoDB ObjectId as bytes32)
     * @param user Address of the user making the booking
     * @param amount Amount of tokens to escrow (usually 1)
     */
    function escrowToken(
        bytes32 bookingId,
        address user,
        uint256 amount
    ) external onlyBackend whenNotPaused nonReentrant {
        if (user == address(0)) revert InvalidAddress();
        if (amount == 0) revert InvalidAmount();
        if (escrows[bookingId].isActive) revert EscrowAlreadyExists();

        // Check user has enough tokens
        if (momaiToken.balanceOf(user) < amount) revert InsufficientBalance();

        // Transfer tokens from user to this contract
        momaiToken.safeTransferFrom(user, address(this), amount);

        // Record the escrow
        escrows[bookingId] = Escrow({
            user: user,
            amount: amount,
            createdAt: block.timestamp,
            isActive: true
        });

        totalEscrowed += amount;

        emit TokenEscrowed(bookingId, user, amount);
    }

    /**
     * @dev Refund escrowed tokens back to user (booking failed)
     * @param bookingId Unique booking identifier
     */
    function refundToUser(bytes32 bookingId) external onlyBackend nonReentrant {
        Escrow storage escrow = escrows[bookingId];
        if (!escrow.isActive) revert EscrowNotActive();

        address user = escrow.user;
        uint256 amount = escrow.amount;

        // Mark as inactive before transfer (prevent reentrancy)
        escrow.isActive = false;
        totalEscrowed -= amount;

        // Transfer tokens back to user
        momaiToken.safeTransfer(user, amount);

        emit TokenRefunded(bookingId, user, amount);
    }

    /**
     * @dev Release escrowed tokens to treasury (booking succeeded)
     * @param bookingId Unique booking identifier
     */
    function releaseToTreasury(bytes32 bookingId) external onlyBackend nonReentrant {
        Escrow storage escrow = escrows[bookingId];
        if (!escrow.isActive) revert EscrowNotActive();

        address user = escrow.user;
        uint256 amount = escrow.amount;

        // Mark as inactive before transfer (prevent reentrancy)
        escrow.isActive = false;
        totalEscrowed -= amount;

        // Transfer tokens to treasury
        momaiToken.safeTransfer(treasuryWallet, amount);

        emit TokenReleased(bookingId, user, amount, treasuryWallet);
    }

    /**
     * @dev Get escrow details for a booking
     * @param bookingId Unique booking identifier
     */
    function getEscrow(bytes32 bookingId) external view returns (
        address user,
        uint256 amount,
        uint256 createdAt,
        bool isActive
    ) {
        Escrow storage escrow = escrows[bookingId];
        return (escrow.user, escrow.amount, escrow.createdAt, escrow.isActive);
    }

    /**
     * @dev Check if an escrow is active
     * @param bookingId Unique booking identifier
     */
    function isEscrowActive(bytes32 bookingId) external view returns (bool) {
        return escrows[bookingId].isActive;
    }

    /**
     * @dev Update the backend wallet address
     * @param _newBackendWallet New backend wallet address
     */
    function setBackendWallet(address _newBackendWallet) external onlyOwner {
        if (_newBackendWallet == address(0)) revert InvalidAddress();
        address oldWallet = backendWallet;
        backendWallet = _newBackendWallet;
        emit BackendWalletUpdated(oldWallet, _newBackendWallet);
    }

    /**
     * @dev Update the treasury wallet address
     * @param _newTreasuryWallet New treasury wallet address
     */
    function setTreasuryWallet(address _newTreasuryWallet) external onlyOwner {
        if (_newTreasuryWallet == address(0)) revert InvalidAddress();
        address oldWallet = treasuryWallet;
        treasuryWallet = _newTreasuryWallet;
        emit TreasuryWalletUpdated(oldWallet, _newTreasuryWallet);
    }

    /**
     * @dev Pause/unpause the contract
     * @param _paused Whether to pause the contract
     */
    function setPaused(bool _paused) external onlyOwner {
        paused = _paused;
        emit Paused(_paused);
    }

    /**
     * @dev Emergency withdraw tokens (only owner, for stuck tokens)
     * @param token Token address to withdraw
     * @param to Address to send tokens to
     * @param amount Amount to withdraw
     */
    function emergencyWithdraw(
        address token,
        address to,
        uint256 amount
    ) external onlyOwner {
        if (to == address(0)) revert InvalidAddress();
        IERC20(token).safeTransfer(to, amount);
    }
}
