import { ethers } from "hardhat";

async function main() {
  const escrowPrivateKey = process.env.ESCROW_BACKEND_PRIVATE_KEY;
  if (!escrowPrivateKey) {
    throw new Error("ESCROW_BACKEND_PRIVATE_KEY not set in .env");
  }
  const escrowWallet = new ethers.Wallet(escrowPrivateKey);
  
  console.log("Escrow backend wallet address:", escrowWallet.address);
  
  // Check current balance
  const balance = await ethers.provider.getBalance(escrowWallet.address);
  console.log("Current balance:", ethers.formatEther(balance), "AVAX");
  
  // Send 0.5 AVAX for gas
  const [signer] = await ethers.getSigners();
  console.log(`Sending 0.5 AVAX from ${signer.address} to ${escrowWallet.address}`);
  
  const tx = await signer.sendTransaction({
    to: escrowWallet.address,
    value: ethers.parseEther("0.5")
  });
  
  console.log("TX Hash:", tx.hash);
  await tx.wait();
  
  const newBalance = await ethers.provider.getBalance(escrowWallet.address);
  console.log("New balance:", ethers.formatEther(newBalance), "AVAX");
}

main().catch(console.error);
