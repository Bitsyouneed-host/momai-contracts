import { ethers, network, run } from "hardhat";

async function main() {
  const networkName = network.name;
  console.log(`\nDeploying MockUSDT (USDT.BMW) to ${networkName}...`);
  console.log("=".repeat(50));

  const [deployer] = await ethers.getSigners();
  console.log(`Deployer: ${deployer.address}`);

  const balance = await ethers.provider.getBalance(deployer.address);
  console.log(`Balance: ${ethers.formatEther(balance)} AVAX\n`);

  if (balance === 0n) {
    throw new Error("Deployer has no funds!");
  }

  // Deploy MockUSDT
  console.log("Deploying MockUSDT...");
  const MockUSDT = await ethers.getContractFactory("MockUSDT");
  const token = await MockUSDT.deploy();
  await token.waitForDeployment();

  const tokenAddress = await token.getAddress();
  console.log(`MockUSDT deployed to: ${tokenAddress}`);

  // Mint 1,000,000 USDT.BMW to deployer (6 decimals)
  const mintAmount = 1000000n * 10n ** 6n; // 1M tokens
  const mintTx = await token.mint(deployer.address, mintAmount);
  await mintTx.wait();
  console.log(`Minted 1,000,000 USDT.BMW to ${deployer.address}`);

  // Verify on block explorer
  if (networkName !== "hardhat" && networkName !== "localhost") {
    console.log("\nWaiting for block confirmations...");
    await token.deploymentTransaction()?.wait(5);

    console.log("Verifying contract...");
    try {
      await run("verify:verify", {
        address: tokenAddress,
        constructorArguments: [],
      });
      console.log("Contract verified!");
    } catch (error: any) {
      if (error.message.includes("Already Verified")) {
        console.log("Already verified!");
      } else {
        console.log("Verification failed:", error.message);
        console.log(`  npx hardhat verify --network ${networkName} ${tokenAddress}`);
      }
    }
  }

  console.log("\n" + "=".repeat(50));
  console.log("MOCK USDT DEPLOYMENT SUMMARY");
  console.log("=".repeat(50));
  console.log(`Network: ${networkName}`);
  console.log(`MockUSDT Address: ${tokenAddress}`);
  console.log(`Symbol: USDT.BMW`);
  console.log(`Decimals: 6`);
  console.log(`\nUpdate USDT_ADDRESSES.avalancheFuji in deploy.ts to:`);
  console.log(`  "${tokenAddress}"`);
  console.log("=".repeat(50));

  return tokenAddress;
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
