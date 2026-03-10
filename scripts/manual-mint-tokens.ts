import { ethers } from "hardhat";

async function main() {
  const tokenAddress = process.env.MOMAI_TOKEN_ADDRESS;
  const userAddress = process.env.TEST_USER_ADDRESS;
  if (!tokenAddress) throw new Error("MOMAI_TOKEN_ADDRESS not set in .env");
  if (!userAddress) throw new Error("TEST_USER_ADDRESS not set in .env");
  const amount = 30; // Pro tier tokens
  
  console.log("Manually minting", amount, "MOMAI tokens to", userAddress);
  
  const token = await ethers.getContractAt("MomAIToken", tokenAddress);
  
  // Check owner
  const owner = await token.owner();
  const [signer] = await ethers.getSigners();
  console.log("Contract owner:", owner);
  console.log("Signer address:", signer.address);
  
  if (owner.toLowerCase() !== signer.address.toLowerCase()) {
    console.error("ERROR: Signer is not the contract owner!");
    return;
  }
  
  // Get balance before
  const balanceBefore = await token.tokenBalance(userAddress);
  console.log("Balance before:", balanceBefore.toString());
  
  // Mint tokens
  console.log("Minting...");
  const tx = await token.mint(userAddress, amount);
  console.log("Transaction hash:", tx.hash);
  
  const receipt = await tx.wait();
  console.log("Transaction confirmed in block:", receipt?.blockNumber);
  
  // Get balance after
  const balanceAfter = await token.tokenBalance(userAddress);
  console.log("Balance after:", balanceAfter.toString());
  
  console.log("SUCCESS! Minted", amount, "MOMAI tokens to", userAddress);
}

main().catch(console.error);
