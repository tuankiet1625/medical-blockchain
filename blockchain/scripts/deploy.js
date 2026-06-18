const { ethers } = require("hardhat");

async function main() {
  const Factory = await ethers.getContractFactory("MedicalRecords");
  const contract = await Factory.deploy();
  await contract.waitForDeployment();

  console.log("Contract deployed tại:", await contract.getAddress());
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
