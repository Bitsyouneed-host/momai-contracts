import { ethers } from "hardhat";

async function main() {
  const tokenAddress = process.env.MOMAI_TOKEN_ADDRESS;
  if (!tokenAddress) throw new Error("MOMAI_TOKEN_ADDRESS not set in .env");

  const expectedBackendWallet = process.env.ESCROW_BACKEND_WALLET;

  const abi = [
    "function backendWallet() view returns (address)",
    "function owner() view returns (address)"
  ];

  const contract = await ethers.getContractAt(abi, tokenAddress);

  const backendWallet = await contract.backendWallet();
  const owner = await contract.owner();

  console.log("Token Contract:", tokenAddress);
  console.log("Backend Wallet:", backendWallet);
  console.log("Contract Owner:", owner);
  if (expectedBackendWallet) {
    console.log("");
    console.log("Expected Backend Wallet:", expectedBackendWallet);
  }
}

main().catch(console.error);
