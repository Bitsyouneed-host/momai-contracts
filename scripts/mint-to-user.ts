import { ethers } from "hardhat";

async function main() {
  const tokenAddress = process.env.MOMAI_TOKEN_ADDRESS;
  const recipient = process.env.TEST_USER_ADDRESS_2 || process.env.TEST_USER_ADDRESS;
  if (!tokenAddress) throw new Error("MOMAI_TOKEN_ADDRESS not set in .env");
  if (!recipient) throw new Error("TEST_USER_ADDRESS or TEST_USER_ADDRESS_2 not set in .env");
  const amount = 10;
  
  console.log("Connecting to token contract...");
  const token = await ethers.getContractAt("MomAIToken", tokenAddress);
  
  console.log(`Minting ${amount} tokens to ${recipient}`);
  const tx = await token.mint(recipient, ethers.parseEther(amount.toString()));
  console.log("TX Hash:", tx.hash);
  
  console.log("Waiting for confirmation...");
  await tx.wait();
  console.log("Done! 10 MOMAI tokens sent.");
}

main().catch(console.error);
