import { ethers } from "hardhat";

async function main() {
  const userAddress = process.env.TEST_USER_ADDRESS;
  const backendWallet = process.env.ESCROW_BACKEND_WALLET;
  const tokenAddress = process.env.MOMAI_TOKEN_ADDRESS;
  if (!userAddress) throw new Error("TEST_USER_ADDRESS not set in .env");
  if (!backendWallet) throw new Error("ESCROW_BACKEND_WALLET not set in .env");
  if (!tokenAddress) throw new Error("MOMAI_TOKEN_ADDRESS not set in .env");

  const rpcUrl = process.env.AVALANCHE_FUJI_RPC_URL || "https://api.avax-test.network/ext/bc/C/rpc";
  const provider = new ethers.JsonRpcProvider(rpcUrl);
  
  // ERC20 Transfer event signature
  const transferTopic = ethers.id("Transfer(address,address,uint256)");
  
  // Get transfer logs from/to user
  const logs = await provider.getLogs({
    address: tokenAddress,
    topics: [transferTopic],
    fromBlock: 0,
    toBlock: "latest"
  });
  
  console.log("MOMAI Token Transfer History:\n");
  
  for (const log of logs) {
    const from = "0x" + log.topics[1].slice(26);
    const to = "0x" + log.topics[2].slice(26);
    const value = BigInt(log.data) / BigInt(10**18);
    
    // Only show transfers involving user or backend wallet
    if (from.toLowerCase() === userAddress.toLowerCase() || 
        to.toLowerCase() === userAddress.toLowerCase() ||
        from.toLowerCase() === backendWallet.toLowerCase() ||
        to.toLowerCase() === backendWallet.toLowerCase()) {
      
      const block = await provider.getBlock(log.blockNumber);
      const date = new Date(block!.timestamp * 1000).toLocaleString();
      
      let direction = "";
      if (from.toLowerCase() === userAddress.toLowerCase()) {
        direction = "SENT";
      } else if (to.toLowerCase() === userAddress.toLowerCase()) {
        direction = "RECEIVED";
      }
      
      console.log(`${date}`);
      console.log(`  ${direction} ${value} MOMAI`);
      console.log(`  From: ${from}`);
      console.log(`  To:   ${to}`);
      console.log(`  Tx:   ${log.transactionHash}`);
      console.log("");
    }
  }
  
  // Check backend wallet balance
  const tokenAbi = ["function tokenBalance(address) view returns (uint256)"];
  const token = new ethers.Contract(tokenAddress, tokenAbi, provider);
  const backendBalance = await token.tokenBalance(backendWallet);
  console.log("Backend Wallet MOMAI Balance:", backendBalance.toString(), "tokens");
}

main().catch(console.error);
