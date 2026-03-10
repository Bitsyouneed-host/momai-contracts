import { ethers } from "hardhat";

async function main() {
  // The escrow backend private key from Railway (truncated in display)
  // We need to derive the address from it
  const escrowPrivateKey = process.env.ESCROW_BACKEND_PRIVATE_KEY;
  
  if (!escrowPrivateKey) {
    console.log("ESCROW_BACKEND_PRIVATE_KEY not set, checking deployer balance instead");
    const [signer] = await ethers.getSigners();
    const balance = await ethers.provider.getBalance(signer.address);
    console.log(`Deployer ${signer.address} balance: ${ethers.formatEther(balance)} AVAX`);
    return;
  }
  
  const wallet = new ethers.Wallet(escrowPrivateKey);
  console.log("Escrow backend wallet address:", wallet.address);
  
  const rpcUrl = process.env.AVALANCHE_FUJI_RPC_URL || "https://api.avax-test.network/ext/bc/C/rpc";
  const provider = new ethers.JsonRpcProvider(rpcUrl);
  const balance = await provider.getBalance(wallet.address);
  console.log("Balance:", ethers.formatEther(balance), "AVAX");
}

main().catch(console.error);
