import { ethers } from "hardhat";

async function main() {
  const address = process.env.TEST_USER_ADDRESS_2 || process.env.TEST_USER_ADDRESS;
  if (!address) throw new Error("TEST_USER_ADDRESS or TEST_USER_ADDRESS_2 not set in .env");
  const balance = await ethers.provider.getBalance(address);
  console.log(`AVAX Balance for ${address}: ${ethers.formatEther(balance)} AVAX`);
}

main().catch(console.error);
