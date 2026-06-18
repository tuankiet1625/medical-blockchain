import { ethers, BrowserProvider, Contract } from "ethers";
import type { Signer } from "ethers";
import MedicalRecordsABI from "../abi/MedicalRecords.json";
import type { MedicalRecord } from "../types";

// Paste địa chỉ contract sau khi deploy vào đây
const CONTRACT_ADDRESS: string = import.meta.env.VITE_CONTRACT_ADDRESS ?? "";

// Kiểm tra MetaMask có tồn tại không
function assertMetaMask(): void {
  if (!window.ethereum) {
    throw new Error("MetaMask chưa được cài đặt!");
  }
}

async function getProvider(): Promise<BrowserProvider> {
  assertMetaMask();
  return new ethers.BrowserProvider(window.ethereum as ethers.Eip1193Provider);
}

async function getSigner(): Promise<Signer> {
  const provider = await getProvider();
  await provider.send("eth_requestAccounts", []);
  return provider.getSigner();
}

export async function getContract(): Promise<Contract> {
  const signer = await getSigner();
  return new Contract(CONTRACT_ADDRESS, MedicalRecordsABI.abi, signer);
}

export async function getCurrentAddress(): Promise<string> {
  const signer = await getSigner();
  return signer.getAddress();
}

// ── Các hàm tương tác contract ──────────────────────────────

export async function addRecord(
  patientAddress: string,
  ipfsCID: string,
  recordType: string,
  description: string,
): Promise<void> {
  const contract = await getContract();
  const tx = await contract.addRecord(
    patientAddress,
    ipfsCID,
    recordType,
    description,
  );
  await tx.wait(); // Chờ block confirm
}

export async function getRecords(
  patientAddress: string,
): Promise<MedicalRecord[]> {
  const contract = await getContract();
  const raw = await contract.getRecords(patientAddress);

  // Map từ Solidity struct → TypeScript interface
  return raw.map((r: any) => ({
    id: r.id.toString(),
    ipfsCid: r.ipfsCID,
    recordType: r.recordType,
    description: r.description,
    timestamp: r.timestamp.toString(),
    uploadedBy: r.uploadedBy,
    exists: r.exists,
  }));
}

export async function grantAccess(doctorAddress: string): Promise<void> {
  const contract = await getContract();
  const tx = await contract.grantAccess(doctorAddress);
  await tx.wait();
}

export async function revokeAccess(doctorAddress: string): Promise<void> {
  const contract = await getContract();
  const tx = await contract.revokeAccess(doctorAddress);
  await tx.wait();
}

export async function checkAccess(
  patientAddress: string,
  doctorAddress: string,
): Promise<boolean> {
  const contract = await getContract();
  return contract.hasAccess(patientAddress, doctorAddress);
}

export async function signAccessConsent(
  patientAddress: string,
  doctorAddress: string,
  scope: number,
  expiresAt: number,
  nonce: number,
): Promise<{ signature: string; chainId: number }> {
  assertMetaMask();
  const provider = await getProvider();
  const network = await provider.getNetwork();
  const chainId = Number(network.chainId);
  const signer = await provider.getSigner();

  const domain = {
    name: "MedicalRecords",
    version: "1",
    chainId: chainId,
    verifyingContract: CONTRACT_ADDRESS,
  };

  const types = {
    AccessConsent: [
      { name: "patient", type: "address" },
      { name: "doctor", type: "address" },
      { name: "scope", type: "uint8" },
      { name: "expiresAt", type: "uint256" },
      { name: "nonce", type: "uint256" },
    ],
  };

  const value = {
    patient: patientAddress,
    doctor: doctorAddress,
    scope: scope,
    expiresAt: expiresAt,
    nonce: nonce,
  };

  const signature = await signer.signTypedData(domain, types, value);
  return { signature, chainId };
}

export async function signRevokeConsent(
  patientAddress: string,
  doctorAddress: string,
  nonce: number,
): Promise<{ signature: string; chainId: number }> {
  assertMetaMask();
  const provider = await getProvider();
  const network = await provider.getNetwork();
  const chainId = Number(network.chainId);
  const signer = await provider.getSigner();

  const domain = {
    name: "MedicalRecords",
    version: "1",
    chainId: chainId,
    verifyingContract: CONTRACT_ADDRESS,
  };

  const types = {
    RevokeConsent: [
      { name: "patient", type: "address" },
      { name: "doctor", type: "address" },
      { name: "nonce", type: "uint256" },
    ],
  };

  const value = {
    patient: patientAddress,
    doctor: doctorAddress,
    nonce: nonce,
  };

  const signature = await signer.signTypedData(domain, types, value);
  return { signature, chainId };
}
