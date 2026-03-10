import { ethers, network, run } from "hardhat";

/**
 * Deploy all MOM AI contracts to Avalanche Fuji testnet
 *
 * Usage:
 *   npx hardhat run scripts/deploy-fuji.ts --network avalancheFuji
 *
 * Prerequisites:
 *   1. Fund deployer wallet with Fuji AVAX: https://core.app/tools/testnet-faucet/?token=C
 *   2. Set DEPLOYER_PRIVATE_KEY in .env
 *   3. Optionally set ESCROW_BACKEND_WALLET and ESCROW_TREASURY_WALLET in .env
 */
async function main() {
  const networkName = network.name;

  if (networkName !== "avalancheFuji") {
    console.error(
      "This script is designed for Avalanche Fuji. Use --network avalancheFuji"
    );
    process.exit(1);
  }

  console.log("\n" + "=".repeat(60));
  console.log("  MOM AI - Avalanche Fuji Testnet Deployment");
  console.log("=".repeat(60));

  // Get deployer
  const [deployer] = await ethers.getSigners();
  console.log(`\nDeployer: ${deployer.address}`);

  const balance = await ethers.provider.getBalance(deployer.address);
  console.log(`Balance: ${ethers.formatEther(balance)} AVAX\n`);

  if (balance === 0n) {
    console.error("Deployer has no AVAX! Get testnet AVAX from:");
    console.error("  https://core.app/tools/testnet-faucet/?token=C");
    process.exit(1);
  }

  const backendWallet =
    process.env.ESCROW_BACKEND_WALLET || deployer.address;
  const treasuryWallet =
    process.env.ESCROW_TREASURY_WALLET || deployer.address;
  const paymentWallet =
    process.env.PAYMENT_WALLET_ADDRESS || deployer.address;

  // ============================================================
  // Step 1: Deploy MomAISeasonPass (NFT)
  // ============================================================
  console.log("\n[1/3] Deploying MomAISeasonPass...");

  // Pricing in AVAX (testnet values)
  // Pro: ~$9.99/month ~ 0.3 AVAX for testnet
  // Pro+: ~$19.99/month ~ 0.6 AVAX for testnet
  const proPriceMonthly = ethers.parseEther("0.3");
  const proPlusPriceMonthly = ethers.parseEther("0.6");

  console.log(
    `  Pro price: ${ethers.formatEther(proPriceMonthly)} AVAX/month`
  );
  console.log(
    `  Pro+ price: ${ethers.formatEther(proPlusPriceMonthly)} AVAX/month`
  );
  console.log(`  Payment wallet: ${paymentWallet}`);

  const MomAISeasonPass = await ethers.getContractFactory("MomAISeasonPass");
  const seasonPass = await MomAISeasonPass.deploy(
    proPriceMonthly,
    proPlusPriceMonthly,
    paymentWallet
  );
  await seasonPass.waitForDeployment();
  const nftAddress = await seasonPass.getAddress();
  console.log(`  Deployed to: ${nftAddress}`);

  // ============================================================
  // Step 2: Deploy MomAIToken (ERC20)
  // ============================================================
  console.log("\n[2/3] Deploying MomAIToken...");
  console.log(`  Backend wallet: ${backendWallet}`);

  const MomAIToken = await ethers.getContractFactory("MomAIToken");
  const token = await MomAIToken.deploy(backendWallet);
  await token.waitForDeployment();
  const tokenAddress = await token.getAddress();
  console.log(`  Deployed to: ${tokenAddress}`);

  // ============================================================
  // Step 3: Deploy MomAIEscrow
  // ============================================================
  console.log("\n[3/3] Deploying MomAIEscrow...");
  console.log(`  Token address: ${tokenAddress}`);
  console.log(`  Backend wallet: ${backendWallet}`);
  console.log(`  Treasury wallet: ${treasuryWallet}`);

  const MomAIEscrow = await ethers.getContractFactory("MomAIEscrow");
  const escrow = await MomAIEscrow.deploy(
    tokenAddress,
    backendWallet,
    treasuryWallet
  );
  await escrow.waitForDeployment();
  const escrowAddress = await escrow.getAddress();
  console.log(`  Deployed to: ${escrowAddress}`);

  // ============================================================
  // Verify contracts on Snowtrace
  // ============================================================
  console.log("\nWaiting for block confirmations before verification...");
  await seasonPass.deploymentTransaction()?.wait(5);

  const contracts = [
    {
      name: "MomAISeasonPass",
      address: nftAddress,
      args: [proPriceMonthly, proPlusPriceMonthly, paymentWallet],
    },
    {
      name: "MomAIToken",
      address: tokenAddress,
      args: [backendWallet],
    },
    {
      name: "MomAIEscrow",
      address: escrowAddress,
      args: [tokenAddress, backendWallet, treasuryWallet],
    },
  ];

  for (const contract of contracts) {
    try {
      console.log(`\nVerifying ${contract.name}...`);
      await run("verify:verify", {
        address: contract.address,
        constructorArguments: contract.args,
      });
      console.log(`  ${contract.name} verified!`);
    } catch (error: any) {
      if (error.message.includes("Already Verified")) {
        console.log(`  ${contract.name} already verified.`);
      } else {
        console.log(`  Verification failed: ${error.message}`);
      }
    }
  }

  // ============================================================
  // Summary
  // ============================================================
  console.log("\n" + "=".repeat(60));
  console.log("  DEPLOYMENT COMPLETE - Avalanche Fuji");
  console.log("=".repeat(60));
  console.log(`\n  MomAISeasonPass (NFT):  ${nftAddress}`);
  console.log(`  MomAIToken (ERC20):     ${tokenAddress}`);
  console.log(`  MomAIEscrow:            ${escrowAddress}`);
  console.log(`\n  Owner/Deployer:         ${deployer.address}`);
  console.log(`  Backend Wallet:         ${backendWallet}`);
  console.log(`  Treasury Wallet:        ${treasuryWallet}`);
  console.log(`  Payment Wallet:         ${paymentWallet}`);

  console.log("\n\nAdd these to your backend .env:");
  console.log("─".repeat(60));
  console.log(`NFT_CONTRACT_ADDRESS_AVALANCHE_FUJI=${nftAddress}`);
  console.log(`MOMAI_TOKEN_ADDRESS_AVALANCHE_FUJI=${tokenAddress}`);
  console.log(`MOMAI_ESCROW_CONTRACT_ADDRESS=${escrowAddress}`);
  console.log(`ESCROW_BACKEND_PRIVATE_KEY=<your-backend-wallet-private-key>`);
  console.log(`ESCROW_TREASURY_WALLET=${treasuryWallet}`);
  console.log("─".repeat(60));

  console.log("\n\nView on Snowtrace:");
  console.log(`  NFT:    https://testnet.snowtrace.io/address/${nftAddress}`);
  console.log(`  Token:  https://testnet.snowtrace.io/address/${tokenAddress}`);
  console.log(`  Escrow: https://testnet.snowtrace.io/address/${escrowAddress}`);
  console.log("");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
