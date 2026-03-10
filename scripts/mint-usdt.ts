import { ethers } from "hardhat";

async function main() {
  const recipient = "0x80d46e4e8e1ffb286c1be035ee09f637c5cfa3da";
  const mockUsdtAddress = "0xb64808c1Aaf5374794aE91C7C6331f48367fec32";
  const amount = 200000n * 10n ** 6n; // 200,000 USDT.BMW (6 decimals)

  const MockUSDT = await ethers.getContractAt("MockUSDT", mockUsdtAddress);

  console.log(`Minting 200,000 USDT.BMW to ${recipient}...`);
  const tx = await MockUSDT.mint(recipient, amount);
  await tx.wait();
  console.log(`TX Hash: ${tx.hash}`);

  const balance = await MockUSDT.balanceOf(recipient);
  console.log(`Balance: ${ethers.formatUnits(balance, 6)} USDT.BMW`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
