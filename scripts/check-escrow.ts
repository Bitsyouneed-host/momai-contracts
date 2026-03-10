import { ethers } from "hardhat";

async function main() {
  const escrowAddress = process.env.MOMAI_ESCROW_CONTRACT_ADDRESS;
  const tokenAddress = process.env.MOMAI_TOKEN_ADDRESS;
  const userAddress = process.env.TEST_USER_ADDRESS_2 || process.env.TEST_USER_ADDRESS;
  const treasuryAddress = process.env.ESCROW_TREASURY_WALLET;
  if (!escrowAddress) throw new Error("MOMAI_ESCROW_CONTRACT_ADDRESS not set in .env");
  if (!tokenAddress) throw new Error("MOMAI_TOKEN_ADDRESS not set in .env");
  if (!userAddress) throw new Error("TEST_USER_ADDRESS or TEST_USER_ADDRESS_2 not set in .env");
  if (!treasuryAddress) throw new Error("ESCROW_TREASURY_WALLET not set in .env");
  
  // Check token balances
  const token = await ethers.getContractAt("MomAIToken", tokenAddress);
  
  const userBalance = await token.balanceOf(userAddress);
  const escrowBalance = await token.balanceOf(escrowAddress);
  const treasuryBalance = await token.balanceOf(treasuryAddress);
  
  console.log("=== Token Balances ===");
  console.log(`User (${userAddress}): ${ethers.formatEther(userBalance)} MOMAI`);
  console.log(`Escrow (${escrowAddress}): ${ethers.formatEther(escrowBalance)} MOMAI`);
  console.log(`Treasury (${treasuryAddress}): ${ethers.formatEther(treasuryBalance)} MOMAI`);
}

main().catch(console.error);
