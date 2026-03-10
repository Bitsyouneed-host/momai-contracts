import { ethers } from "hardhat";

async function main() {
  const escrowAddress = process.env.MOMAI_ESCROW_CONTRACT_ADDRESS;
  if (!escrowAddress) {
    throw new Error("MOMAI_ESCROW_CONTRACT_ADDRESS not set in .env");
  }

  // We need the booking ID that was escrowed
  // Let's first check what bookings are in escrow
  const escrow = await ethers.getContractAt("MomAIEscrow", escrowAddress);

  // The escrow backend wallet needs to call this
  const escrowPrivateKey = process.env.ESCROW_BACKEND_PRIVATE_KEY;
  if (!escrowPrivateKey) {
    throw new Error("ESCROW_BACKEND_PRIVATE_KEY not set in .env");
  }
  const rpcUrl = process.env.AVALANCHE_FUJI_RPC_URL || "https://api.avax-test.network/ext/bc/C/rpc";
  const provider = new ethers.JsonRpcProvider(rpcUrl);
  const escrowWallet = new ethers.Wallet(escrowPrivateKey, provider);

  console.log("Escrow backend wallet:", escrowWallet.address);

  // Connect escrow contract with the backend wallet
  const escrowWithSigner = escrow.connect(escrowWallet);

  // We need to find the booking ID - let's check the recent booking logs
  // For now, let's try a common booking ID format
  console.log("\nChecking escrow contract state...");

  // Get the token balance in escrow
  const tokenAddress = process.env.MOMAI_TOKEN_ADDRESS;
  if (!tokenAddress) {
    throw new Error("MOMAI_TOKEN_ADDRESS not set in .env");
  }
  const token = await ethers.getContractAt("MomAIToken", tokenAddress);
  const escrowBalance = await token.balanceOf(escrowAddress);
  console.log("Escrow balance:", ethers.formatEther(escrowBalance), "MOMAI");
}

main().catch(console.error);
