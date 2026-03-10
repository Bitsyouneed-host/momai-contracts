import { ethers, network, run } from "hardhat";

async function main() {
  const networkName = network.name;
  console.log(`\nDeploying MomAIToken to ${networkName}...`);
  console.log("=".repeat(50));

  // Get deployer
  const [deployer] = await ethers.getSigners();
  console.log(`Deployer address: ${deployer.address}`);

  // Check balance
  const balance = await ethers.provider.getBalance(deployer.address);
  const nativeSymbol =
    networkName.includes("avalanche") || networkName.includes("Fuji")
      ? "AVAX"
      : "ETH";
  console.log(
    `Deployer balance: ${ethers.formatEther(balance)} ${nativeSymbol}\n`
  );

  if (balance === 0n) {
    throw new Error("Deployer has no funds!");
  }

  // Backend wallet - same as payment wallet, will be used to deduct tokens
  const backendWallet = process.env.ESCROW_BACKEND_WALLET || deployer.address;
  if (!process.env.ESCROW_BACKEND_WALLET) {
    console.log("WARNING: ESCROW_BACKEND_WALLET not set, using deployer address");
  }

  console.log(`Backend wallet: ${backendWallet}\n`);

  // Deploy contract
  console.log("Deploying MomAIToken contract...");
  const MomAIToken = await ethers.getContractFactory("MomAIToken");
  const contract = await MomAIToken.deploy(backendWallet);

  await contract.waitForDeployment();
  const contractAddress = await contract.getAddress();

  console.log(`\nMomAIToken deployed to: ${contractAddress}`);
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
        constructorArguments: [backendWallet],
      });
      console.log("Contract verified successfully!");
    } catch (error: any) {
      if (error.message.includes("Already Verified")) {
        console.log("Contract is already verified!");
      } else {
        console.log("Verification failed:", error.message);
        console.log("You can verify manually later with:");
        console.log(
          `  npx hardhat verify --network ${networkName} ${contractAddress} ${backendWallet}`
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
  console.log(`Backend Wallet: ${backendWallet}`);
  console.log("\nAdd this to your backend .env:");
  console.log(
    `MOMAI_TOKEN_ADDRESS_${networkName.toUpperCase()}=${contractAddress}`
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
