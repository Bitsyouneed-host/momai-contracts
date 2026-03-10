# MOM AI Contract Deployments

## Contracts

### MomAISeasonPass (NFT)
- **Name:** MOM AI Season Pass
- **Symbol:** MOMPASS
- **Standard:** ERC-721 (with Enumerable)
- **Version:** v3 (with direct payment to wallet)

### MomAIToken (ERC-20)
- **Name:** MOM AI Token
- **Symbol:** MOMAI
- **Standard:** ERC-20
- **Decimals:** 18
- **Purpose:** Token for app actions (calls, cancel, reschedule)

## Owner Wallet
- **Address:** `0xe5a082b3da5074069950B92D2851Ab37033e1126`

## Payment Wallet (receives all payments directly)
- **Address:** `0x147d2F9a1d73Be10AD79248CC93C351a45d62952`

## Contract Pricing (Testnet)
- **Pro (monthly):** 0.003 AVAX
- **Pro+ (monthly):** 0.006 AVAX
- **Discounts:** 10% for 3 months, 25% for 12 months

---

## Testnet Deployments

### MomAISeasonPass (NFT) - v3

| Network | Chain ID | Contract Address | Explorer | Status |
|---------|----------|------------------|----------|--------|
| Avalanche Fuji | 43113 | `0x8582f94bD89b7349e30EE986E019509369183930` | [View](https://testnet.snowtrace.io/address/0x8582f94bD89b7349e30EE986E019509369183930) | Deployed |

---

## Mainnet Deployments

| Network | Chain ID | Contract Address | Explorer | Status |
|---------|----------|------------------|----------|--------|
| Avalanche C-Chain | 43114 | - | - | Not deployed |

---

## Contract Functions

### User Functions
- `publicMint(uint8 tier, uint8 durationMonths)` - Users mint their own pass by paying (payment goes directly to payment wallet)
- `getPrice(uint8 tier, uint8 durationMonths)` - Get price for a tier/duration combo

### Owner Functions
- `mint(...)` - Owner can mint passes for free (for backend-initiated mints)
- `setPricing(proPriceMonthly, proPlusPriceMonthly)` - Update pricing
- `setPaymentWallet(address)` - Update payment wallet address
- `withdraw()` - Withdraw any remaining funds in contract (emergency)

---

## Payment Flow

```
User calls publicMint() with AVAX
    ↓
Contract mints NFT to user
    ↓
Payment sent directly to: 0x147d2F9a1d73Be10AD79248CC93C351a45d62952
    ↓
Excess refunded to user
```

---

## Backend .env Configuration

### Testnet
```env
# Testnet Contract Addresses (v3)
NFT_CONTRACT_ADDRESS_AVALANCHE_FUJI=0x8582f94bD89b7349e30EE986E019509369183930

# Payment wallet (receives all payments)
PAYMENT_WALLET_ADDRESS=0x147d2F9a1d73Be10AD79248CC93C351a45d62952
```

### Mainnet (after deployment)
```env
# Mainnet Contract Addresses
NFT_CONTRACT_ADDRESS_AVALANCHE=0x...

# Payment wallet
PAYMENT_WALLET_ADDRESS=0x147d2F9a1d73Be10AD79248CC93C351a45d62952
```

---

## Deployment Commands

```bash
cd contracts

# Testnet
npm run deploy:fuji

# Mainnet
npm run deploy:avalanche
```
