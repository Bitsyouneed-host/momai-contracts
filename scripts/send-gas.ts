import { ethers } from "hardhat";

async function main() {
  const recipient = process.env.TEST_USER_ADDRESS_2 || process.env.TEST_USER_ADDRESS;
  if (!recipient) throw new Error("TEST_USER_ADDRESS or TEST_USER_ADDRESS_2 not set in .env");
  const amount = "0.05"; // 0.05 AVAX for gas
  
  const [signer] = await ethers.getSigners();
  console.log(`Sending ${amount} AVAX from ${signer.address} to ${recipient}`);
  
  const tx = await signer.sendTransaction({
    to: recipient,
    value: ethers.parseEther(amount)
  });
  
  console.log("TX Hash:", tx.hash);
  await tx.wait();
  console.log("Done! Sent 0.05 AVAX for gas.");
}

main().catch(console.error);
