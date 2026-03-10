import { ethers } from "hardhat";

async function main() {
  const userAddress = process.env.TEST_USER_ADDRESS;
  const tokenAddress = process.env.MOMAI_TOKEN_ADDRESS;
  if (!userAddress) throw new Error("TEST_USER_ADDRESS not set in .env");
  if (!tokenAddress) throw new Error("MOMAI_TOKEN_ADDRESS not set in .env");

  // Get provider
  const rpcUrl = process.env.AVALANCHE_FUJI_RPC_URL || "https://api.avax-test.network/ext/bc/C/rpc";
  const provider = new ethers.JsonRpcProvider(rpcUrl);
  
  // Check ETH balance
  const ethBalance = await provider.getBalance(userAddress);
  console.log("Address:", userAddress);
  console.log("ETH Balance:", ethers.formatEther(ethBalance), "ETH");
  
  // Check MOMAI token balance
  const tokenAbi = [
    "function tokenBalance(address) view returns (uint256)",
    "function balanceOf(address) view returns (uint256)"
  ];
  const token = new ethers.Contract(tokenAddress, tokenAbi, provider);
  
  const momaiBalance = await token.tokenBalance(userAddress);
  const rawBalance = await token.balanceOf(userAddress);
  
  console.log("MOMAI Balance:", momaiBalance.toString(), "tokens");
  console.log("MOMAI Raw Balance:", ethers.formatEther(rawBalance), "(with decimals)");
}

main().catch(console.error);
