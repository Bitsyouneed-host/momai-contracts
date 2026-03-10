import { ethers, network, run } from "hardhat";

// USDT addresses per network
const USDT_ADDRESSES: Record<string, string> = {
  avalanche: "0x9702230A8Ea53601f5cD2dc00fDBc13d4dF4A8c7",
  avalancheFuji: "0xb64808c1Aaf5374794aE91C7C6331f48367fec32", // MockUSDT (USDT.BMW) for testing
};

// Chainlink AVAX/USD price feed addresses
const CHAINLINK_FEEDS: Record<string, string> = {
  avalanche: "0x0A77230d17318075983913bC2145DB16C7366156",
  avalancheFuji: "0x5498BB86BC934c8D34FDA08E81D444153d0D06aD",
};

async function main() {
  const networkName = network.name;
  console.log(`\nDeploying MomAISeasonPass to ${networkName}...`);
  console.log("=".repeat(50));

  // Get deployer
  const [deployer] = await ethers.getSigners();
  console.log(`Deployer address: ${deployer.address}`);

  // Check balance
  const balance = await ethers.provider.getBalance(deployer.address);
  console.log(`Deployer balance: ${ethers.formatEther(balance)} AVAX\n`);

  if (balance === 0n) {
    throw new Error("Deployer has no funds!");
  }

  // USD pricing (6 decimals, matching USDT)
  const proPriceUSD = 29000000;    // $29.00
  const proPlusPriceUSD = 72000000; // $72.00

  // Payment wallet
  const paymentWallet = process.env.PAYMENT_WALLET_ADDRESS || deployer.address;
  if (!process.env.PAYMENT_WALLET_ADDRESS) {
    console.log("WARNING: PAYMENT_WALLET_ADDRESS not set, using deployer address");
  }

  // USDT token address
  const usdtAddress = USDT_ADDRESSES[networkName];
  if (!usdtAddress) {
    throw new Error(`No USDT address configured for ${networkName}`);
  }

  // Chainlink price feed address
  const priceFeedAddress = CHAINLINK_FEEDS[networkName];
  if (!priceFeedAddress) {
    throw new Error(`No Chainlink price feed configured for ${networkName}`);
  }

  console.log(`Pro price (USD): $${(proPriceUSD / 1000000).toFixed(2)}`);
  console.log(`Pro+ price (USD): $${(proPlusPriceUSD / 1000000).toFixed(2)}`);
  console.log(`Payment wallet: ${paymentWallet}`);
  console.log(`USDT token: ${usdtAddress}`);
  console.log(`Chainlink AVAX/USD feed: ${priceFeedAddress}\n`);

  // Deploy contract
  console.log("Deploying contract...");
  const MomAISeasonPass = await ethers.getContractFactory("MomAISeasonPass");
  const contract = await MomAISeasonPass.deploy(
    proPriceUSD,
    proPlusPriceUSD,
    paymentWallet,
    usdtAddress,
    priceFeedAddress
  );

  await contract.waitForDeployment();
  const contractAddress = await contract.getAddress();

  console.log(`\nMomAISeasonPass deployed to: ${contractAddress}`);
  console.log(`Transaction hash: ${contract.deploymentTransaction()?.hash}`);

  // Wait for confirmations before verifying
  if (networkName !== "hardhat" && networkName !== "localhost") {
    console.log("\nWaiting for block confirmations...");
    await contract.deploymentTransaction()?.wait(5);

    // Verify on block explorer
    console.log("\nVerifying contract on block explorer...");
    try {
      await run("verify:verify", {
        address: contractAddress,
        constructorArguments: [
          proPriceUSD,
          proPlusPriceUSD,
          paymentWallet,
          usdtAddress,
          priceFeedAddress,
        ],
      });
      console.log("Contract verified successfully!");
    } catch (error: any) {
      if (error.message.includes("Already Verified")) {
        console.log("Contract is already verified!");
      } else {
        console.log("Verification failed:", error.message);
        console.log("You can verify manually later with:");
        console.log(
          `  npx hardhat verify --network ${networkName} ${contractAddress} ${proPriceUSD} ${proPlusPriceUSD} ${paymentWallet} ${usdtAddress} ${priceFeedAddress}`
        );
      }
    }
  }

  // Output deployment info
  console.log("\n" + "=".repeat(50));
  console.log("DEPLOYMENT SUMMARY");
  console.log("=".repeat(50));
  console.log(`Network: ${networkName}`);
  console.log(`Contract Address: ${contractAddress}`);
  console.log(`Owner: ${deployer.address}`);
  console.log(`Payment Wallet: ${paymentWallet}`);
  console.log(`USDT Token: ${usdtAddress}`);
  console.log(`Chainlink Feed: ${priceFeedAddress}`);
  console.log("\nAdd this to your backend .env:");
  console.log(
    `NFT_CONTRACT_ADDRESS_${networkName.toUpperCase()}=${contractAddress}`
  );
  console.log("=".repeat(50));

  return contractAddress;
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
