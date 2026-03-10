import { ethers } from "hardhat";

async function main() {
  const tokenAddress = process.env.MOMAI_TOKEN_ADDRESS;
  const userAddress = process.env.TEST_USER_ADDRESS;
  if (!tokenAddress) throw new Error("MOMAI_TOKEN_ADDRESS not set in .env");
  if (!userAddress) throw new Error("TEST_USER_ADDRESS not set in .env");
  
  const abi = [
    "function balanceOf(address) view returns (uint256)",
    "function totalSupply() view returns (uint256)",
    "function tokenBalance(address) view returns (uint256)",
    "function owner() view returns (address)"
  ];
  
  const contract = await ethers.getContractAt(abi, tokenAddress);
  
  const totalSupply = await contract.totalSupply();
  const tokenBalance = await contract.tokenBalance(userAddress);
  const owner = await contract.owner();
  
  console.log("MOMAI Token Contract:", tokenAddress);
  console.log("User Address:", userAddress);
  console.log("Total Supply:", ethers.formatEther(totalSupply));
  console.log("User Token Balance:", tokenBalance.toString());
  console.log("Contract Owner:", owner);
}

main().catch(console.error);
