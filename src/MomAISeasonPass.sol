// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721Enumerable.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/Base64.sol";
import "@openzeppelin/contracts/utils/Strings.sol";

/// @notice Chainlink AggregatorV3Interface for price feeds
interface AggregatorV3Interface {
    function latestRoundData() external view returns (
        uint80 roundId,
        int256 answer,
        uint256 startedAt,
        uint256 updatedAt,
        uint80 answeredInRound
    );
    function decimals() external view returns (uint8);
}

/**
 * @title MomAISeasonPass
 * @dev NFT-based subscription pass for MOM AI app
 * Supports payments in native AVAX (priced via Chainlink) or USDT
 */
contract MomAISeasonPass is ERC721, ERC721Enumerable, Ownable {
    using Strings for uint256;
    using Strings for uint8;
    using Strings for uint32;
    using Strings for uint64;
    using SafeERC20 for IERC20;

    // Subscription tiers
    uint8 public constant TIER_PRO = 1;
    uint8 public constant TIER_PRO_PLUS = 2;

    // Pass information stored on-chain
    struct PassInfo {
        uint8 tier;           // 1 = Pro, 2 = Pro+
        uint32 callsPerMonth; // Number of AI calls included
        uint64 startDate;     // Unix timestamp when pass was minted
        uint64 expiresAt;     // Unix timestamp when pass expires
        string purchaseChain; // Chain where payment was made
    }

    // Mapping from token ID to pass info
    mapping(uint256 => PassInfo) public passes;

    // Counter for token IDs
    uint256 private _nextTokenId;

    // USD prices (6 decimals, matching USDT)
    uint256 public proPriceUSD;       // e.g. 29000000 = $29.00
    uint256 public proPlusPriceUSD;   // e.g. 72000000 = $72.00

    // Legacy: native token prices in wei (fallback if no Chainlink)
    uint256 public proPriceMonthly;
    uint256 public proPlusPriceMonthly;

    // Pass duration options (in seconds)
    uint256 public constant DURATION_1_MONTH = 30 days;
    uint256 public constant DURATION_3_MONTHS = 90 days;
    uint256 public constant DURATION_12_MONTHS = 365 days;

    // Calls per month for each tier
    uint32 public constant PRO_CALLS_PER_MONTH = 30;
    uint32 public constant PRO_PLUS_CALLS_PER_MONTH = 75;

    // Payment wallet - where all payments are sent
    address payable public paymentWallet;

    // USDT token contract
    IERC20 public immutable usdtToken;

    // Chainlink AVAX/USD price feed
    AggregatorV3Interface public immutable priceFeed;

    // Max staleness for Chainlink price (1 hour)
    uint256 public constant PRICE_STALENESS = 1 hours;

    // Allow 5% tolerance for native token payments
    uint256 public constant NATIVE_TOLERANCE_BPS = 500; // 5% in basis points

    // Events
    event PassMinted(
        uint256 indexed tokenId,
        address indexed to,
        uint8 tier,
        uint32 callsPerMonth,
        uint64 expiresAt
    );
    event PassExtended(uint256 indexed tokenId, uint64 newExpiresAt);
    event PassUpgraded(uint256 indexed tokenId, uint8 newTier, uint32 newCallsPerMonth);
    event PaymentWalletUpdated(address indexed oldWallet, address indexed newWallet);

    constructor(
        uint256 _proPriceUSD,
        uint256 _proPlusPriceUSD,
        address payable _paymentWallet,
        address _usdtToken,
        address _priceFeed
    ) ERC721("MOM AI Season Pass", "MOMPASS") Ownable(msg.sender) {
        require(_paymentWallet != address(0), "Payment wallet cannot be zero");
        require(_usdtToken != address(0), "USDT token cannot be zero");
        require(_priceFeed != address(0), "Price feed cannot be zero");

        proPriceUSD = _proPriceUSD;
        proPlusPriceUSD = _proPlusPriceUSD;
        paymentWallet = _paymentWallet;
        usdtToken = IERC20(_usdtToken);
        priceFeed = AggregatorV3Interface(_priceFeed);

        // Set legacy native prices as fallback (0.3 / 0.6 AVAX)
        proPriceMonthly = 0.3 ether;
        proPlusPriceMonthly = 0.6 ether;
    }

    // ==================== PRICING ====================

    /**
     * @dev Set USD pricing for tiers (owner only)
     * @param _proPriceUSD Price for Pro tier in USDT units (6 decimals)
     * @param _proPlusPriceUSD Price for Pro+ tier in USDT units (6 decimals)
     */
    function setPricingUSD(uint256 _proPriceUSD, uint256 _proPlusPriceUSD) external onlyOwner {
        proPriceUSD = _proPriceUSD;
        proPlusPriceUSD = _proPlusPriceUSD;
    }

    /**
     * @dev Set legacy native token pricing (owner only, fallback)
     */
    function setPricing(uint256 _proPriceMonthly, uint256 _proPlusPriceMonthly) external onlyOwner {
        proPriceMonthly = _proPriceMonthly;
        proPlusPriceMonthly = _proPlusPriceMonthly;
    }

    /**
     * @dev Get AVAX/USD price from Chainlink (8 decimals)
     */
    function getAVAXPrice() public view returns (uint256) {
        (
            ,
            int256 answer,
            ,
            uint256 updatedAt,
        ) = priceFeed.latestRoundData();

        require(answer > 0, "Invalid price from Chainlink");
        require(block.timestamp - updatedAt <= PRICE_STALENESS, "Stale price data");

        return uint256(answer); // 8 decimals
    }

    /**
     * @dev Calculate total USD price for a tier and duration (6 decimals)
     */
    function getUSDPrice(uint8 tier, uint8 durationMonths) public view returns (uint256) {
        require(tier == TIER_PRO || tier == TIER_PRO_PLUS, "Invalid tier");
        require(durationMonths == 1 || durationMonths == 3 || durationMonths == 12, "Invalid duration");

        uint256 monthlyPrice = tier == TIER_PRO ? proPriceUSD : proPlusPriceUSD;
        uint256 totalPrice = monthlyPrice * durationMonths;

        // Apply discount for longer durations
        if (durationMonths == 3) {
            totalPrice = totalPrice * 90 / 100; // 10% discount
        } else if (durationMonths == 12) {
            totalPrice = totalPrice * 75 / 100; // 25% discount
        }

        return totalPrice;
    }

    /**
     * @dev Calculate AVAX amount needed based on USD price via Chainlink
     * @return avaxAmount Amount in wei
     */
    function getAVAXAmount(uint8 tier, uint8 durationMonths) public view returns (uint256) {
        uint256 usdPrice = getUSDPrice(tier, durationMonths); // 6 decimals
        uint256 avaxPrice = getAVAXPrice(); // 8 decimals

        // usdPrice (6 dec) * 1e20 / avaxPrice (8 dec) = result in 18 decimals (wei)
        return (usdPrice * 1e20) / avaxPrice;
    }

    /**
     * @dev Get the price for a tier and duration (legacy, in native wei)
     */
    function getPrice(uint8 tier, uint8 durationMonths) external view returns (uint256) {
        // Try Chainlink first
        try this.getAVAXAmount(tier, durationMonths) returns (uint256 amount) {
            return amount;
        } catch {
            // Fallback to legacy pricing
            require(tier == TIER_PRO || tier == TIER_PRO_PLUS, "Invalid tier");
            require(durationMonths == 1 || durationMonths == 3 || durationMonths == 12, "Invalid duration");

            uint256 monthlyPrice = tier == TIER_PRO ? proPriceMonthly : proPlusPriceMonthly;
            uint256 totalPrice = monthlyPrice * durationMonths;

            if (durationMonths == 3) {
                totalPrice = totalPrice * 90 / 100;
            } else if (durationMonths == 12) {
                totalPrice = totalPrice * 75 / 100;
            }

            return totalPrice;
        }
    }

    // ==================== MINTING WITH AVAX ====================

    /**
     * @dev Mint a pass by paying with native AVAX, priced via Chainlink
     */
    function publicMint(uint8 tier, uint8 durationMonths) external payable returns (uint256) {
        require(tier == TIER_PRO || tier == TIER_PRO_PLUS, "Invalid tier");
        require(durationMonths == 1 || durationMonths == 3 || durationMonths == 12, "Invalid duration");

        // Calculate expected AVAX using Chainlink
        uint256 expectedAVAX = getAVAXAmount(tier, durationMonths);

        // Allow 5% tolerance for price movement during tx
        uint256 minPayment = expectedAVAX * (10000 - NATIVE_TOLERANCE_BPS) / 10000;
        require(msg.value >= minPayment, "Insufficient AVAX payment");

        // Mint the NFT
        uint256 tokenId = _mintPass(msg.sender, tier, durationMonths, "avalanche");

        // Send payment to payment wallet
        paymentWallet.transfer(msg.value);

        return tokenId;
    }

    // ==================== MINTING WITH USDT ====================

    /**
     * @dev Mint a pass by paying with USDT
     * User must have approved this contract to spend their USDT
     */
    function publicMintWithUSDT(uint8 tier, uint8 durationMonths) external returns (uint256) {
        require(tier == TIER_PRO || tier == TIER_PRO_PLUS, "Invalid tier");
        require(durationMonths == 1 || durationMonths == 3 || durationMonths == 12, "Invalid duration");

        // Calculate USDT price
        uint256 totalPrice = getUSDPrice(tier, durationMonths);
        require(totalPrice > 0, "Invalid price");

        // Transfer USDT from user to payment wallet
        usdtToken.safeTransferFrom(msg.sender, paymentWallet, totalPrice);

        // Mint the NFT
        uint256 tokenId = _mintPass(msg.sender, tier, durationMonths, "avalanche");

        return tokenId;
    }

    // ==================== INTERNAL MINT ====================

    function _mintPass(
        address to,
        uint8 tier,
        uint8 durationMonths,
        string memory chain
    ) internal returns (uint256) {
        uint256 duration;
        if (durationMonths == 1) {
            duration = DURATION_1_MONTH;
        } else if (durationMonths == 3) {
            duration = DURATION_3_MONTHS;
        } else {
            duration = DURATION_12_MONTHS;
        }

        uint64 expiresAt = uint64(block.timestamp + duration);
        uint32 callsPerMonth = tier == TIER_PRO ? PRO_CALLS_PER_MONTH : PRO_PLUS_CALLS_PER_MONTH;

        uint256 tokenId = _nextTokenId++;
        _safeMint(to, tokenId);

        passes[tokenId] = PassInfo({
            tier: tier,
            callsPerMonth: callsPerMonth,
            startDate: uint64(block.timestamp),
            expiresAt: expiresAt,
            purchaseChain: chain
        });

        emit PassMinted(tokenId, to, tier, callsPerMonth, expiresAt);

        return tokenId;
    }

    // ==================== OWNER FUNCTIONS ====================

    /**
     * @dev Withdraw any remaining funds in contract (owner only)
     */
    function withdraw() external onlyOwner {
        paymentWallet.transfer(address(this).balance);
    }

    /**
     * @dev Update the payment wallet address (owner only)
     */
    function setPaymentWallet(address payable _newPaymentWallet) external onlyOwner {
        require(_newPaymentWallet != address(0), "Payment wallet cannot be zero");
        address oldWallet = paymentWallet;
        paymentWallet = _newPaymentWallet;
        emit PaymentWalletUpdated(oldWallet, _newPaymentWallet);
    }

    /**
     * @dev Mint a new season pass NFT (owner only, free mint for backend)
     */
    function mint(
        address to,
        uint8 tier,
        uint32 callsPerMonth,
        uint64 expiresAt,
        string calldata purchaseChain
    ) external onlyOwner returns (uint256) {
        require(tier == TIER_PRO || tier == TIER_PRO_PLUS, "Invalid tier");
        require(expiresAt > block.timestamp, "Expiration must be in future");
        require(to != address(0), "Cannot mint to zero address");

        uint256 tokenId = _nextTokenId++;
        _safeMint(to, tokenId);

        passes[tokenId] = PassInfo({
            tier: tier,
            callsPerMonth: callsPerMonth,
            startDate: uint64(block.timestamp),
            expiresAt: expiresAt,
            purchaseChain: purchaseChain
        });

        emit PassMinted(tokenId, to, tier, callsPerMonth, expiresAt);

        return tokenId;
    }

    /**
     * @dev Extend an existing pass's expiration
     */
    function extendPass(uint256 tokenId, uint64 newExpiresAt) external onlyOwner {
        require(_ownerOf(tokenId) != address(0), "Token does not exist");
        require(newExpiresAt > passes[tokenId].expiresAt, "New expiration must be later");

        passes[tokenId].expiresAt = newExpiresAt;

        emit PassExtended(tokenId, newExpiresAt);
    }

    /**
     * @dev Upgrade a pass to a higher tier
     */
    function upgradePass(
        uint256 tokenId,
        uint8 newTier,
        uint32 newCallsPerMonth
    ) external onlyOwner {
        require(_ownerOf(tokenId) != address(0), "Token does not exist");
        require(newTier == TIER_PRO || newTier == TIER_PRO_PLUS, "Invalid tier");

        passes[tokenId].tier = newTier;
        passes[tokenId].callsPerMonth = newCallsPerMonth;

        emit PassUpgraded(tokenId, newTier, newCallsPerMonth);
    }

    // ==================== VIEW FUNCTIONS ====================

    /**
     * @dev Check if a pass is currently valid (not expired)
     */
    function isValid(uint256 tokenId) public view returns (bool) {
        return _ownerOf(tokenId) != address(0) &&
               passes[tokenId].expiresAt > block.timestamp;
    }

    /**
     * @dev Get the remaining days on a pass
     */
    function daysRemaining(uint256 tokenId) public view returns (uint256) {
        if (!isValid(tokenId)) {
            return 0;
        }
        return (passes[tokenId].expiresAt - block.timestamp) / 1 days;
    }

    /**
     * @dev Get all pass info for a token
     */
    function getPassInfo(uint256 tokenId) external view returns (
        uint8 tier,
        uint32 callsPerMonth,
        uint64 startDate,
        uint64 expiresAt,
        string memory purchaseChain,
        bool valid
    ) {
        require(_ownerOf(tokenId) != address(0), "Token does not exist");
        PassInfo memory info = passes[tokenId];
        return (
            info.tier,
            info.callsPerMonth,
            info.startDate,
            info.expiresAt,
            info.purchaseChain,
            isValid(tokenId)
        );
    }

    /**
     * @dev Find a valid pass owned by an address
     */
    function getValidPassForOwner(address owner) external view returns (uint256) {
        uint256 balance = balanceOf(owner);
        for (uint256 i = 0; i < balance; i++) {
            uint256 tokenId = tokenOfOwnerByIndex(owner, i);
            if (isValid(tokenId)) {
                return tokenId;
            }
        }
        revert("No valid pass found");
    }

    /**
     * @dev Check if an address has any valid pass
     */
    function hasValidPass(address owner) external view returns (bool) {
        uint256 balance = balanceOf(owner);
        for (uint256 i = 0; i < balance; i++) {
            uint256 tokenId = tokenOfOwnerByIndex(owner, i);
            if (isValid(tokenId)) {
                return true;
            }
        }
        return false;
    }

    // ==================== METADATA ====================

    function _getTierName(uint8 tier) internal pure returns (string memory) {
        if (tier == TIER_PRO) return "Pro";
        if (tier == TIER_PRO_PLUS) return "Pro+";
        return "Unknown";
    }

    function _generateImage(uint256 tokenId) internal view returns (string memory) {
        PassInfo memory info = passes[tokenId];
        string memory tierName = _getTierName(info.tier);
        string memory status = isValid(tokenId) ? "ACTIVE" : "EXPIRED";
        string memory statusColor = isValid(tokenId) ? "#22c55e" : "#ef4444";
        string memory bgColor = info.tier == TIER_PRO_PLUS ? "#8b5cf6" : "#3b82f6";

        return string(abi.encodePacked(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 250">',
            '<defs><linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">',
            '<stop offset="0%" style="stop-color:', bgColor, '"/>',
            '<stop offset="100%" style="stop-color:#1e1b4b"/></linearGradient></defs>',
            '<rect width="400" height="250" fill="url(#bg)" rx="20"/>',
            '<text x="30" y="45" font-family="Arial,sans-serif" font-size="24" font-weight="bold" fill="white">MOM AI</text>',
            '<text x="30" y="75" font-family="Arial,sans-serif" font-size="18" fill="rgba(255,255,255,0.8)">Season Pass</text>',
            '<text x="30" y="130" font-family="Arial,sans-serif" font-size="36" font-weight="bold" fill="white">', tierName, '</text>',
            '<text x="30" y="165" font-family="Arial,sans-serif" font-size="16" fill="rgba(255,255,255,0.8)">', uint256(info.callsPerMonth).toString(), ' calls/month</text>',
            '<rect x="30" y="195" width="80" height="28" rx="14" fill="', statusColor, '"/>',
            '<text x="70" y="214" font-family="Arial,sans-serif" font-size="12" font-weight="bold" fill="white" text-anchor="middle">', status, '</text>',
            '<text x="370" y="230" font-family="Arial,sans-serif" font-size="12" fill="rgba(255,255,255,0.5)" text-anchor="end">#', tokenId.toString(), '</text>',
            '</svg>'
        ));
    }

    function tokenURI(uint256 tokenId) public view override returns (string memory) {
        require(_ownerOf(tokenId) != address(0), "Token does not exist");

        PassInfo memory info = passes[tokenId];
        string memory tierName = _getTierName(info.tier);
        string memory image = _generateImage(tokenId);

        string memory json = string(abi.encodePacked(
            '{"name":"MOM AI Season Pass - ', tierName, ' #', tokenId.toString(), '",',
            '"description":"Monthly subscription pass for MOM AI - ', tierName, ' tier with ', uint256(info.callsPerMonth).toString(), ' AI calls per month.",',
            '"image":"data:image/svg+xml;base64,', Base64.encode(bytes(image)), '",',
            '"attributes":[',
            '{"trait_type":"Tier","value":"', tierName, '"},',
            '{"trait_type":"Calls Per Month","value":', uint256(info.callsPerMonth).toString(), '},',
            '{"trait_type":"Start Date","display_type":"date","value":', uint256(info.startDate).toString(), '},',
            '{"trait_type":"Expiration Date","display_type":"date","value":', uint256(info.expiresAt).toString(), '},',
            '{"trait_type":"Purchase Chain","value":"', info.purchaseChain, '"},',
            '{"trait_type":"Status","value":"', isValid(tokenId) ? "Active" : "Expired", '"},',
            '{"trait_type":"Days Remaining","value":', daysRemaining(tokenId).toString(), '}',
            ']}'
        ));

        return string(abi.encodePacked(
            "data:application/json;base64,",
            Base64.encode(bytes(json))
        ));
    }

    // Required overrides for ERC721Enumerable
    function _update(address to, uint256 tokenId, address auth)
        internal
        override(ERC721, ERC721Enumerable)
        returns (address)
    {
        return super._update(to, tokenId, auth);
    }

    function _increaseBalance(address account, uint128 value)
        internal
        override(ERC721, ERC721Enumerable)
    {
        super._increaseBalance(account, value);
    }

    function supportsInterface(bytes4 interfaceId)
        public
        view
        override(ERC721, ERC721Enumerable)
        returns (bool)
    {
        return super.supportsInterface(interfaceId);
    }
}
