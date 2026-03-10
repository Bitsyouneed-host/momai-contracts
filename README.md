# MOM AI Smart Contracts & Wallet System

Smart contracts powering the MOM AI platform: an ERC-20 token for booking payments, an ERC-721 NFT for subscriptions, and a token escrow contract for the AI booking flow. Built with Solidity 0.8.20 and Hardhat, deployed on Avalanche.

## Contracts Overview

| Contract | Type | Purpose |
|----------|------|---------|
| **MomAIToken** | ERC-20 | MOMAI token — spent 1 per AI booking call |
| **MomAISeasonPass** | ERC-721 | NFT subscription passes (Pro / Pro+) |
| **MomAIEscrow** | Escrow | Holds tokens during booking, releases on success, refunds on failure |
| **MockUSDT** | ERC-20 | Test stablecoin (USDT.BMW) for Fuji testnet |

## Supported Chains

| Chain | Chain ID | Explorer |
|-------|----------|----------|
| Avalanche C-Chain | 43114 | snowtrace.io |
| Avalanche Fuji (testnet) | 43113 | testnet.snowtrace.io |

---

## Wallet Roles

The system uses four distinct wallets, each with a specific role. **Only public addresses are stored in code or documentation — private keys are stored exclusively in Railway environment variables and local `.env` files (gitignored).**

### Backend Wallet

The backend wallet is the operational wallet that the Node.js server uses to execute on-chain transactions on behalf of users.

**What it does:**
- Calls `escrowToken()` to lock a user's MOMAI token when a booking starts
- Calls `releaseToTreasury()` to send the escrowed token to treasury on booking success
- Calls `refundToUser()` to return the escrowed token on booking failure/cancellation
- Calls `deductToken()` on the MOMAI token contract as a fallback when escrow isn't possible

**How it's configured:**
- Set as `backendWallet` in both MomAIToken and MomAIEscrow contracts at deployment
- The contract's `onlyBackend` modifier restricts escrow/deduct operations to this wallet
- Private key is stored in `ESCROW_BACKEND_PRIVATE_KEY` env var (Railway + local `.env`)
- Public address is stored in `ESCROW_BACKEND_WALLET` env var

### Treasury Wallet

The treasury wallet is the destination for tokens from successful bookings — it's where the platform earns revenue.

**What it does:**
- Receives 1 MOMAI token every time a booking succeeds (via `releaseToTreasury()`)
- Receives tokens when users exceed their free cancellation limit
- Accumulates platform revenue in MOMAI tokens

**How it's configured:**
- Set as `treasuryWallet` in the MomAIEscrow contract at deployment
- Can be updated by the contract owner via `setTreasuryWallet()`
- Public address is stored in `ESCROW_TREASURY_WALLET` env var

### Payment Wallet

The payment wallet receives crypto payments when users purchase NFT Season Passes.

**What it does:**
- Receives AVAX when users mint via `publicMint()`
- Receives USDT when users mint via `publicMintWithUSDT()`
- This is the revenue wallet for subscription purchases

**How it's configured:**
- Set as `paymentWallet` in MomAISeasonPass contract at deployment
- Can be updated by the contract owner via `setPaymentWallet()`
- Public address is stored in `PAYMENT_WALLET_ADDRESS` env var

### Owner Wallet (Deployer)

The deployer wallet owns all three contracts and has admin privileges.

**What it does:**
- Deploys contracts
- Mints MOMAI tokens to users after NFT purchase
- Mints NFT Season Passes via backend (free mints for verified payments)
- Can update backend/treasury/payment wallet addresses
- Can pause the escrow contract in emergencies
- Can emergency withdraw stuck tokens

**How it's configured:**
- Whoever deploys the contracts becomes the owner
- Private key is stored in `DEPLOYER_PRIVATE_KEY` env var (used only for deployment)
- Also referenced as `NFT_MINTING_PRIVATE_KEY` in the backend for runtime minting operations

---

## How The Contracts Work

### MomAIToken (ERC-20)

The MOMAI token is the utility token for the MOM AI platform. Users spend 1 token per AI booking action (call, cancel, reschedule).

**Token Economics:**
- Users receive tokens when they mint an NFT Season Pass
- Pro tier: 30 tokens, Pro+ tier: 75 tokens
- 1 token is escrowed per booking attempt
- Successful bookings: token goes to treasury
- Failed/cancelled bookings: token refunded to user

**Key Roles:**
- **Owner** (deployer): Can mint tokens and batch mint
- **Backend Wallet**: Can deduct 1 token from users per action via `deductToken()`

**Functions:**

| Function | Access | Description |
|----------|--------|-------------|
| `mint(to, amount)` | Owner | Mint tokens to an address |
| `batchMint(recipients[], amounts[])` | Owner | Bulk mint to multiple addresses |
| `deductToken(from, reason)` | Backend/Owner | Deduct 1 token, transfers to backend wallet |
| `hasTokens(user)` | Public (view) | Returns true if user has >= 1 token |
| `tokenBalance(user)` | Public (view) | Returns balance as whole number |
| `setBackendWallet(address)` | Owner | Update backend wallet |

---

### MomAISeasonPass (ERC-721)

NFT-based subscription passes. When users pay with crypto, an NFT is minted containing their subscription metadata on-chain.

**Tiers & Pricing:**

| Tier | Calls/Month | USD/Month | Discount (3mo) | Discount (12mo) |
|------|-------------|-----------|-----------------|-----------------|
| Pro | 30 | $29 | 10% | 25% |
| Pro+ | 75 | $72 | 10% | 25% |

**Payment Methods:**
- **AVAX** — dynamically priced via Chainlink AVAX/USD oracle (5% tolerance for volatility)
- **USDT** — stablecoin payment at exact USD price

**On-Chain Metadata:**
```
PassInfo {
  tier: 1 (Pro) or 2 (Pro+)
  callsPerMonth: 30 or 75
  startDate: unix timestamp
  expiresAt: unix timestamp
  purchaseChain: "avalanche" or "avalancheFuji"
}
```

Each NFT includes an on-chain SVG with tier name, calls/month, and expiration date via `tokenURI()`.

**Functions:**

| Function | Access | Description |
|----------|--------|-------------|
| `publicMint(tier, durationMonths)` | Public (payable) | Mint by paying AVAX |
| `publicMintWithUSDT(tier, durationMonths)` | Public | Mint by paying USDT (requires approval) |
| `mint(to, tier, callsPerMonth, expiresAt, chain)` | Owner | Free mint (backend use) |
| `extendPass(tokenId, newExpiresAt)` | Owner | Extend expiration |
| `upgradePass(tokenId, newTier, newCallsPerMonth)` | Owner | Upgrade tier |
| `getPrice(tier, durationMonths)` | Public (view) | Get AVAX price via Chainlink |
| `getUSDPrice(tier, durationMonths)` | Public (view) | Get USD price with discounts |
| `isValid(tokenId)` | Public (view) | Check if pass is not expired |
| `hasValidPass(owner)` | Public (view) | Check if address owns a valid pass |
| `getPassInfo(tokenId)` | Public (view) | Get full pass metadata |

---

### MomAIEscrow

Holds MOMAI tokens in escrow during the AI booking process. Prevents token loss — if the AI fails to book, the user gets their token back.

**Roles:**
- **Backend Wallet**: Can escrow, release, and refund tokens
- **Treasury Wallet**: Receives tokens from successful bookings
- **Owner**: Can update wallets, pause contract, emergency withdraw

**Escrow Lifecycle:**

```
User approves escrow contract to spend their MOMAI tokens
                          |
                          v
    [1] User creates booking request
                          |
                          v
    [2] Backend calls escrowToken() — 1 MOMAI moves from user to contract
                          |
                     _____|_____
                    |           |
                    v           v
          Booking succeeds   Booking fails / User cancels
                    |           |
                    v           v
    [3a] releaseToTreasury()  [3b] refundToUser()
          token → treasury     token → user wallet
```

**Functions:**

| Function | Access | Description |
|----------|--------|-------------|
| `escrowToken(bookingId, user, amount)` | Backend | Lock tokens for a booking |
| `releaseToTreasury(bookingId)` | Backend | Send escrowed tokens to treasury |
| `refundToUser(bookingId)` | Backend | Return escrowed tokens to user |
| `getEscrow(bookingId)` | Public (view) | Get escrow details |
| `isEscrowActive(bookingId)` | Public (view) | Check if escrow is active |
| `setPaused(bool)` | Owner | Pause/unpause all operations |
| `emergencyWithdraw(token, to, amount)` | Owner | Recover stuck tokens |

**Booking IDs** are MongoDB ObjectIDs converted to bytes32:
```
bookingId "65abc123..." → 0x3635616263313233...0000 (padded to 32 bytes)
```

**Security:**
- ReentrancyGuard on all state-changing functions
- SafeERC20 for token transfers
- Pausable for emergency stops

---

### MockUSDT (Testnet Only)

ERC-20 test token with 6 decimals (matching real USDT). Symbol: `USDT.BMW`. Anyone can mint — **DO NOT deploy on mainnet**.

---

## Wallet Generation & Management

The backend generates and manages wallets for email-authenticated users. All private keys are encrypted at rest and only decrypted in-memory when needed for signing.

### How Wallets Are Created

When a user registers with email:

1. `ethers.Wallet.createRandom()` generates a new Ethereum wallet
2. Private key and mnemonic are encrypted with **AES-256-CBC**
3. Encrypted data is stored in MongoDB with `select: false` (never returned in API responses)
4. Public address is stored and used for on-chain interactions

```
Registration → generateLocalWallet() → encrypt(privateKey) → MongoDB
                                      → encrypt(mnemonic)   → MongoDB
                                      → address (public)     → MongoDB
```

### Encryption Details

| Property | Value |
|----------|-------|
| Algorithm | AES-256-CBC |
| Key | `API_KEY_ENCRYPTION_SECRET` env var (padded/sliced to 32 bytes) |
| IV | 16 random bytes per encryption |
| Storage format | `iv_hex:encryptedData_hex` |

### When Private Keys Are Decrypted

Private keys are **only** decrypted in-memory for these operations:

| Operation | Trigger | OTP Required |
|-----------|---------|--------------|
| **Escrow approval** | Auto-approve during booking or `/approve-escrow` | No (automatic) |
| **Send funds** | User sends AVAX/USDT/MOMAI/NFT via `/wallet/send/confirm` | Yes |
| **Export wallet** | User exports private key via `/wallet/export/verify-code` | Yes |

### Database Schema

```typescript
generatedWallet: {
  provider: "local" | "coinbase",     // wallet provider
  address: string,                     // public address (lowercase)
  encryptedPrivateKey: string,         // AES-256-CBC (select: false)
  encryptedMnemonic: string,           // AES-256-CBC (select: false)
  chain: string,                       // "avalancheFuji" | "avalanche"
  createdAt: Date
}
```

All sensitive fields (`encryptedPrivateKey`, `encryptedMnemonic`) have `select: false` in the Mongoose schema — they are never included in query results unless explicitly requested with `.select("+generatedWallet.encryptedPrivateKey")`.

### Auto-Approve Escrow Flow

After email verification, the backend automatically approves the escrow contract to spend up to 1000 MOMAI tokens from the user's wallet. This is fire-and-forget — if it fails (e.g., user has no gas), it will be retried during the first booking attempt.

```
Email verified → decrypt private key → approve(escrowContract, 1000 tokens) → done
```

If approval wasn't done at registration, the booking endpoint auto-approves before escrowing:

```
Create booking → escrow fails (NEEDS_APPROVAL) → auto-approve → wait 2s → retry escrow → success
```

### Launch Promo (First 100 Users)

New email-verified users receive:
- 10 MOMAI tokens (minted on-chain)
- 0.05 AVAX (gas money for transactions)
- 29 USDT.BMW (testnet stablecoin)

---

## End-to-End Booking Token Flow

```
1. User registers       → Wallet generated, encrypted, stored
2. User verifies email  → Auto-approve escrow (fire & forget)
                        → Launch promo: 10 MOMAI + 0.05 AVAX + 29 USDT
3. User creates booking → 1 MOMAI token escrowed via smart contract
4a. Booking succeeds    → Token released to treasury wallet
4b. Booking fails       → Token refunded to user wallet
4c. User cancels        → Token refunded (within free limit) or charged
```

**Cancellation Limits:**
- Free tier: 5 free cancellations, then token charged
- Subscribers: 30 cancellations/month, then token charged

---

## Setup

```bash
cd contracts
npm install
cp .env.example .env   # Fill in your keys
```

### Required Environment Variables

| Variable | Description |
|----------|-------------|
| `DEPLOYER_PRIVATE_KEY` | Deployer/owner wallet private key (funds deployment gas) |
| `ESCROW_BACKEND_PRIVATE_KEY` | Backend wallet private key (see [Wallet Roles](#wallet-roles)) |
| `ESCROW_BACKEND_WALLET` | Backend wallet public address |
| `ESCROW_TREASURY_WALLET` | Treasury wallet public address (see [Wallet Roles](#wallet-roles)) |
| `PAYMENT_WALLET_ADDRESS` | Payment wallet public address (see [Wallet Roles](#wallet-roles)) |
| `MOMAI_TOKEN_ADDRESS` | Deployed MOMAI token contract address |
| `SNOWTRACE_API_KEY` | Snowtrace API key for contract verification |

**Never commit private keys to source control.** Store them only in Railway env vars and local `.env` files (gitignored).

## Compile

```bash
npm run compile
```

## Deploy

### Full Testnet Deployment (All 3 Contracts)

```bash
npx hardhat run scripts/deploy-fuji.ts --network avalancheFuji
```

Deploys MomAISeasonPass, MomAIToken, and MomAIEscrow in order, outputs all addresses for your `.env`.

### Individual Deployments

```bash
# Season Pass (NFT) only
npm run deploy:fuji

# Token only
npx hardhat run scripts/deploy-token.ts --network avalancheFuji

# Escrow only (requires MOMAI_TOKEN_ADDRESS in .env)
npx hardhat run scripts/deployEscrow.ts --network avalancheFuji

# Mock USDT (testnet only)
npx hardhat run scripts/deploy-mock-usdt.ts --network avalancheFuji
```

### Mainnet

```bash
npm run deploy:avalanche
```

## Verify

```bash
npx hardhat verify --network avalancheFuji 0xYourContractAddress
```

## Utility Scripts

| Script | Description |
|--------|-------------|
| `check-balances.ts` | Check ETH/AVAX and MOMAI balance for a user |
| `check-escrow-activity.ts` | Monitor escrow transfers and balances |
| `manual-mint-tokens.ts` | Mint 30 MOMAI tokens to a test user |
| `mint-usdt.ts` | Mint test USDT.BMW to an address |

## Testing

```bash
npm test
```

## Gas Costs (Approximate)

| Operation | Gas | Cost at 10 gwei (Avalanche) |
|-----------|-----|----------------------------|
| Deploy Season Pass | ~2.5M | < $0.10 |
| Deploy Token | ~1.5M | < $0.05 |
| Deploy Escrow | ~1.5M | < $0.05 |
| Mint NFT | ~150k | < $0.01 |
| Mint Tokens | ~60k | < $0.01 |
| Escrow Token | ~80k | < $0.01 |
| Release/Refund | ~60k | < $0.01 |
| Approve | ~50k | < $0.01 |

## Deployed Contracts (Testnet)

| Contract | Network | Address | Verified |
|----------|---------|---------|----------|
| MomAISeasonPass | Avalanche Fuji | `0x88a5036f9DCd85bcAC8564CB2Ef4781F8Bb14595` | [View on Snowtrace](https://testnet.snowtrace.io/address/0x88a5036f9DCd85bcAC8564CB2Ef4781F8Bb14595#code) |
| MomAIToken | Avalanche Fuji | `0x9b1341ce9a841318C9e111aFB73F94ef62Efd783` | [View on Snowtrace](https://testnet.snowtrace.io/address/0x9b1341ce9a841318C9e111aFB73F94ef62Efd783#code) |
| MomAIEscrow | Avalanche Fuji | `0x0ff2E031c64731eb94828CFf6F9ecB6d8E901187` | [View on Snowtrace](https://testnet.snowtrace.io/address/0x0ff2E031c64731eb94828CFf6F9ecB6d8E901187#code) |
| MockUSDT (USDT.BMW) | Avalanche Fuji | `0xb64808c1Aaf5374794aE91C7C6331f48367fec32` | [View on Snowtrace](https://testnet.snowtrace.io/address/0xb64808c1Aaf5374794aE91C7C6331f48367fec32#code) |

**External Dependencies:**
| Contract | Network | Address |
|----------|---------|---------|
| Chainlink AVAX/USD | Avalanche Fuji | `0x5498BB86BC934c8D34FDA08E81D444153d0D06aD` |
| Chainlink AVAX/USD | Avalanche C-Chain | `0x0A77230d17318075983913bC2145DB16C7366156` |
| USDT | Avalanche C-Chain | `0x9702230A8Ea53601f5cD2dc00fDBc13d4dF4A8c7` |

## Related Repositories

- [momai-web](https://github.com/Bitsyouneed-host/momai-web) — React web app
- [momai-backend](https://github.com/Bitsyouneed-host/momai-backend) — Node.js/Express API
- [momai-android](https://github.com/Bitsyouneed-host/momai-android) — Android app (Kotlin/Jetpack Compose) *(coming soon)*
- [momai-ios](https://github.com/Bitsyouneed-host/momai-ios) — iOS app (Swift/SwiftUI) *(coming soon)*

## License

Proprietary. All rights reserved.
