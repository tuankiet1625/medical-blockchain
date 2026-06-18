import { ethers } from "ethers";
const MedicalRecords = require("../artifacts/contracts/MedicalRecords.sol/MedicalRecords.json");
const CONTRACT_ADDRESS = "0x5FbDB2315678afecb367f032d93F642f64180aa3";

async function main() {
  // 1. Kết nối provider (local Hardhat)
  const provider = new ethers.JsonRpcProvider("http://127.0.0.1:8545");

  // 2. Lấy signer
  const signer = await provider.getSigner();

  // 3. Khởi tạo contract
  const contract = new ethers.Contract(
    CONTRACT_ADDRESS,
    MedicalRecords.abi,
    signer,
  );

  console.log("=== XEM BLOCK ===");

  const block = await provider.getBlock(8);
  if (block) {
    console.log(block);
  } else {
    console.log("Block not found");
  }

  console.log("\n=== XEM TRANSACTION ===");

  const txHash =
    "0xbc9049fcae65da6e9857a4c07c1777d20743f33346db90baba3a5abc32f8c997";

  const tx = await provider.getTransaction(txHash);
  if (tx) {
    console.log(tx);

    console.log("\n=== XEM RECEIPT ===");
    const receipt = await provider.getTransactionReceipt(txHash);
    console.log(receipt);

    console.log("\n=== DECODE INPUT DATA (QUAN TRỌNG) ===");
    const decoded = contract.interface.parseTransaction({
      data: tx.data,
      value: tx.value,
    });
    console.log(decoded);
  } else {
    console.log("Transaction not found");
  }

  console.log("\n=== ĐỌC DỮ LIỆU THẬT TỪ CONTRACT ===");

  // Ví dụ: gọi function trong contract
  // ⚠️ bạn phải sửa lại đúng function của bạn

  try {
    const myAddress = await signer.getAddress();
    console.log("Địa chỉ ví của bạn:", myAddress);

    const count = await contract.getRecordCount(myAddress);
    console.log(`Số lượng hồ sơ của bạn trên Blockchain: ${count.toString()}`);

    if (count > 0) {
      const records = await contract.getRecords(myAddress);
      console.log("Dữ liệu hồ sơ từ Blockchain:");
      records.forEach((r: any, i: number) => {
        console.log(`\n--- Hồ sơ #${i + 1} ---`);
        console.log("ID:", r.id.toString());
        console.log("IPFS CID:", r.ipfsCID);
        console.log("Loại:", r.recordType);
        console.log("Mô tả:", r.description);
        console.log("Thời gian:", new Date(Number(r.timestamp) * 1000).toLocaleString());
      });
    }
  } catch (err: any) {
    console.log("Lỗi khi truy vấn dữ liệu thực tế:", err.message);
  }
}

main().catch(console.error);
