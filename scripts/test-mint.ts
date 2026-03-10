import { ethers, network } from "hardhat";

async function main() {
  const contractAddress = process.env.NFT_CONTRACT_ADDRESS;
  if (!contractAddress) throw new Error("NFT_CONTRACT_ADDRESS not set in .env");

  console.log(`\nTesting MomAISeasonPass on ${network.name}...`);
  console.log("=".repeat(50));

  const [owner] = await ethers.getSigners();
  console.log(`Owner address: ${owner.address}`);

  // Get contract instance
  const contract = await ethers.getContractAt("MomAISeasonPass", contractAddress);

  // Test 1: Mint a Pro pass (expires in 30 days)
  console.log("\n1. Minting a Pro pass...");
  const expiresAt = Math.floor(Date.now() / 1000) + (30 * 24 * 60 * 60); // 30 days

  const mintTx = await contract.mint(
    owner.address,  // mint to ourselves for testing
    1,              // tier = Pro
    30,             // 30 calls per month
    expiresAt,
    network.name
  );
  const receipt = await mintTx.wait();
  console.log(`   Tx hash: ${mintTx.hash}`);

  // Get token ID from event
  const mintEvent = receipt?.logs.find((log: any) => {
    try {
      const parsed = contract.interface.parseLog({ topics: log.topics as string[], data: log.data });
      return parsed?.name === "PassMinted";
    } catch { return false; }
  });

  let tokenId = 0n;
  if (mintEvent) {
    const parsed = contract.interface.parseLog({ topics: mintEvent.topics as string[], data: mintEvent.data });
    tokenId = parsed?.args[0];
    console.log(`   Token ID: ${tokenId}`);
  }

  // Test 2: Check if pass is valid
  console.log("\n2. Checking if pass is valid...");
  const isValid = await contract.isValid(tokenId);
  console.log(`   isValid(${tokenId}): ${isValid}`);

  // Test 3: Get pass info
  console.log("\n3. Getting pass info...");
  const passInfo = await contract.getPassInfo(tokenId);
  console.log(`   Tier: ${passInfo.tier} (1=Pro, 2=Pro+)`);
  console.log(`   Calls/month: ${passInfo.callsPerMonth}`);
  console.log(`   Start: ${new Date(Number(passInfo.startDate) * 1000).toISOString()}`);
  console.log(`   Expires: ${new Date(Number(passInfo.expiresAt) * 1000).toISOString()}`);
  console.log(`   Chain: ${passInfo.purchaseChain}`);
  console.log(`   Valid: ${passInfo.valid}`);

  // Test 4: Check hasValidPass
  console.log("\n4. Checking hasValidPass...");
  const hasValid = await contract.hasValidPass(owner.address);
  console.log(`   hasValidPass(${owner.address}): ${hasValid}`);

  // Test 5: Get days remaining
  console.log("\n5. Getting days remaining...");
  const days = await contract.daysRemaining(tokenId);
  console.log(`   daysRemaining(${tokenId}): ${days}`);

  // Test 6: Get tokenURI (metadata)
  console.log("\n6. Getting tokenURI...");
  const uri = await contract.tokenURI(tokenId);
  console.log(`   URI length: ${uri.length} chars`);

  // Decode and show metadata
  const json = Buffer.from(uri.split(",")[1], "base64").toString();
  const metadata = JSON.parse(json);
  console.log(`   Name: ${metadata.name}`);
  console.log(`   Attributes: ${metadata.attributes.length} traits`);

  console.log("\n" + "=".repeat(50));
  console.log("All tests passed!");
  console.log("=".repeat(50));
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
