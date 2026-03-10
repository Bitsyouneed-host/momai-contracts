import { ethers } from "hardhat";

async function main() {
  // Use ESCROW_DEPLOYER_PRIVATE_KEY if set, otherwise fall back to default signer
  let deployer;
  if (process.env.ESCROW_DEPLOYER_PRIVATE_KEY) {
    deployer = new ethers.Wallet(
      process.env.ESCROW_DEPLOYER_PRIVATE_KEY,
      ethers.provider
    );
    console.log("Using ESCROW_DEPLOYER_PRIVATE_KEY");
  } else {
    [deployer] = await ethers.getSigners();
    console.log("Using default DEPLOYER_PRIVATE_KEY");
  }

  console.log("Deploying MomAIEscrow contract...");
  console.log("Deployer address:", deployer.address);
  const networkName = (await ethers.provider.getNetwork()).name;
  const nativeSymbol =
    networkName.includes("avalanche") || networkName.includes("fuji")
      ? "AVAX"
      : "ETH";
  console.log(
    "Deployer balance:",
    ethers.formatEther(await ethers.provider.getBalance(deployer.address)),
    nativeSymbol
  );

  // Configuration - UPDATE THESE VALUES
  const MOMAI_TOKEN_ADDRESS = process.env.MOMAI_TOKEN_ADDRESS || "";
  const BACKEND_WALLET = process.env.ESCROW_BACKEND_WALLET || deployer.address;
  const TREASURY_WALLET =
    process.env.ESCROW_TREASURY_WALLET || deployer.address;

  if (!MOMAI_TOKEN_ADDRESS) {
    throw new Error("MOMAI_TOKEN_ADDRESS not set in environment");
  }

  console.log("\nConfiguration:");
  console.log("- MOMAI Token:", MOMAI_TOKEN_ADDRESS);
  console.log("- Backend Wallet:", BACKEND_WALLET);
  console.log("- Treasury Wallet:", TREASURY_WALLET);

  // Deploy MomAIEscrow
  const MomAIEscrow = await ethers.getContractFactory("MomAIEscrow", deployer);
  const escrow = await MomAIEscrow.deploy(
    MOMAI_TOKEN_ADDRESS,
    BACKEND_WALLET,
    TREASURY_WALLET
  );

  await escrow.waitForDeployment();
  const escrowAddress = await escrow.getAddress();

  console.log("\n=== DEPLOYMENT SUCCESSFUL ===");
  console.log("MomAIEscrow deployed to:", escrowAddress);

  console.log("\n=== NEXT STEPS ===");
  console.log("1. Add to your backend .env:");
  console.log(`   MOMAI_ESCROW_CONTRACT_ADDRESS=${escrowAddress}`);
  console.log(`   ESCROW_BACKEND_WALLET=${BACKEND_WALLET}`);
  console.log(`   ESCROW_TREASURY_WALLET=${TREASURY_WALLET}`);
  console.log(
    "\n2. Users need to approve the escrow contract to spend their MOMAI tokens:"
  );
  console.log(`   momaiToken.approve("${escrowAddress}", amount)`);
  console.log("\n3. Verify contract on block explorer:");
  console.log(
    `   npx hardhat verify --network <network> ${escrowAddress} ${MOMAI_TOKEN_ADDRESS} ${BACKEND_WALLET} ${TREASURY_WALLET}`
  );
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
