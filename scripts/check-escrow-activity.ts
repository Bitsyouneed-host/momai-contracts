import { ethers } from "hardhat";

async function main() {
  const escrowAddress = process.env.MOMAI_ESCROW_CONTRACT_ADDRESS;
  const tokenAddress = process.env.MOMAI_TOKEN_ADDRESS;
  const treasuryAddress = process.env.ESCROW_TREASURY_WALLET;
  if (!escrowAddress) throw new Error("MOMAI_ESCROW_CONTRACT_ADDRESS not set in .env");
  if (!tokenAddress) throw new Error("MOMAI_TOKEN_ADDRESS not set in .env");
  if (!treasuryAddress) throw new Error("ESCROW_TREASURY_WALLET not set in .env");

  const rpcUrl = process.env.AVALANCHE_FUJI_RPC_URL || "https://api.avax-test.network/ext/bc/C/rpc";
  const provider = new ethers.JsonRpcProvider(rpcUrl);
  
  // Check current balances
  const token = await ethers.getContractAt("MomAIToken", tokenAddress);
  
  const escrowBalance = await token.balanceOf(escrowAddress);
  const treasuryBalance = await token.balanceOf(treasuryAddress);
  
  console.log("=== Current Balances ===");
  console.log(`Escrow: ${ethers.formatEther(escrowBalance)} MOMAI`);
  console.log(`Treasury: ${ethers.formatEther(treasuryBalance)} MOMAI`);
  
  // Get recent Transfer events to/from escrow
  console.log("\n=== Recent Escrow Activity (Transfer Events) ===");
  
  const currentBlock = await provider.getBlockNumber();
  const fromBlock = currentBlock - 1000; // Last ~1000 blocks
  
  const transferFilter = token.filters.Transfer();
  const events = await token.queryFilter(transferFilter, fromBlock, currentBlock);
  
  const escrowEvents = events.filter(e => 
    e.args[0].toLowerCase() === escrowAddress.toLowerCase() || 
    e.args[1].toLowerCase() === escrowAddress.toLowerCase()
  );
  
  for (const event of escrowEvents.slice(-10)) {
    const block = await event.getBlock();
    const from = event.args[0];
    const to = event.args[1];
    const amount = ethers.formatEther(event.args[2]);
    const time = new Date(block.timestamp * 1000).toLocaleString();
    
    if (to.toLowerCase() === escrowAddress.toLowerCase()) {
      console.log(`[${time}] IN:  ${amount} MOMAI from ${from.slice(0,10)}...`);
    } else {
      console.log(`[${time}] OUT: ${amount} MOMAI to ${to.slice(0,10)}...`);
    }
    console.log(`   TX: ${event.transactionHash}`);
  }
}

main().catch(console.error);
