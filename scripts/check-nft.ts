import { ethers } from "hardhat";

async function main() {
  const nftAddress = process.env.NFT_CONTRACT_ADDRESS;
  const userAddress = process.env.TEST_USER_ADDRESS;
  if (!nftAddress) throw new Error("NFT_CONTRACT_ADDRESS not set in .env");
  if (!userAddress) throw new Error("TEST_USER_ADDRESS not set in .env");
  
  const abi = [
    "function balanceOf(address) view returns (uint256)",
    "function hasValidPass(address) view returns (bool)",
    "function getValidPassForOwner(address) view returns (uint256)",
    "function owner() view returns (address)"
  ];
  
  const contract = await ethers.getContractAt(abi, nftAddress);
  
  const balance = await contract.balanceOf(userAddress);
  const hasValid = await contract.hasValidPass(userAddress);
  const owner = await contract.owner();
  
  console.log("NFT Contract:", nftAddress);
  console.log("User Address:", userAddress);
  console.log("NFT Balance:", balance.toString());
  console.log("Has Valid Pass:", hasValid);
  console.log("Contract Owner:", owner);
  
  if (balance > 0) {
    const tokenId = await contract.getValidPassForOwner(userAddress);
    console.log("Token ID:", tokenId.toString());
  }
}

main().catch(console.error);
