import { ethers } from "hardhat";

async function main() {
  const escrowAddress = process.env.MOMAI_ESCROW_CONTRACT_ADDRESS;
  if (!escrowAddress) {
    throw new Error("MOMAI_ESCROW_CONTRACT_ADDRESS not set in .env");
  }
  const bookingId = process.env.BOOKING_ID || "69768e7fa16a53d1681ea173";

  const escrowPrivateKey = process.env.ESCROW_BACKEND_PRIVATE_KEY;
  if (!escrowPrivateKey) {
    throw new Error("ESCROW_BACKEND_PRIVATE_KEY not set in .env");
  }
  const rpcUrl = process.env.AVALANCHE_FUJI_RPC_URL || "https://api.avax-test.network/ext/bc/C/rpc";
  const provider = new ethers.JsonRpcProvider(rpcUrl);
  const escrowWallet = new ethers.Wallet(escrowPrivateKey, provider);
  
  console.log("Escrow backend wallet:", escrowWallet.address);
  
  const escrow = new ethers.Contract(
    escrowAddress,
    [
      "function releaseToTreasury(bytes32 bookingId) external",
      "function getEscrow(bytes32 bookingId) external view returns (address user, uint256 amount, bool active, uint256 timestamp)"
    ],
    escrowWallet
  );
  
  // Convert booking ID to bytes32
  const bookingIdBytes = ethers.encodeBytes32String(bookingId.slice(0, 31));
  
  console.log("Booking ID:", bookingId);
  console.log("Booking ID bytes32:", bookingIdBytes);
  
  // Check escrow status first
  try {
    const escrowInfo = await escrow.getEscrow(bookingIdBytes);
    console.log("\nEscrow info:");
    console.log("  User:", escrowInfo[0]);
    console.log("  Amount:", ethers.formatEther(escrowInfo[1]), "MOMAI");
    console.log("  Active:", escrowInfo[2]);
    console.log("  Timestamp:", new Date(Number(escrowInfo[3]) * 1000).toISOString());
  } catch (e) {
    console.log("Could not get escrow info, trying release anyway...");
  }
  
  console.log("\nReleasing token to treasury...");
  const tx = await escrow.releaseToTreasury(bookingIdBytes);
  console.log("TX Hash:", tx.hash);
  await tx.wait();
  console.log("Done! Token released to treasury.");
}

main().catch(console.error);
