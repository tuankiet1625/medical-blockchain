import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ethers } from 'ethers';
import { createHash } from 'crypto';
import * as MedicalRecordsABI from './abi/MedicalRecords.json';

@Injectable()
export class BlockchainService implements OnModuleInit {
  private readonly logger = new Logger(BlockchainService.name);
  private provider: ethers.JsonRpcProvider;
  private signer: ethers.Signer;
  private contract: ethers.Contract;
  private nonceLock = Promise.resolve(); // Hàng đợi thực thi tuần tự

  constructor(private configService: ConfigService) {}

  onModuleInit() {
    const rpcUrl = this.configService.get<string>(
      'BLOCKCHAIN_RPC_URL',
      'http://127.0.0.1:8545',
    );
    const privateKey = this.configService.get<string>(
      'BLOCKCHAIN_PRIVATE_KEY',
      '',
    );
    const contractAddress = this.configService.get<string>(
      'CONTRACT_ADDRESS',
      '',
    );

    this.provider = new ethers.JsonRpcProvider(rpcUrl);
    const formattedPrivateKey = privateKey.startsWith('0x')
      ? privateKey
      : `0x${privateKey}`;
    const wallet = new ethers.Wallet(formattedPrivateKey, this.provider);

    // Sử dụng NonceManager để tự động quản lý nonce và xử lý hàng đợi ngầm
    this.signer = new ethers.NonceManager(wallet);

    this.contract = new ethers.Contract(
      contractAddress,
      MedicalRecordsABI.abi,
      this.signer,
    );

    this.logger.log(`Blockchain connected: ${rpcUrl}`);
    this.logger.log(`Contract: ${contractAddress}`);
  }

  /**
   * Unwrap receipt và ném lỗi nếu null (tx dropped/replaced)
   */
  private unwrapReceipt(
    receipt: ethers.ContractTransactionReceipt | null,
    context: string,
  ): ethers.ContractTransactionReceipt {
    if (!receipt) {
      throw new Error(`Transaction was dropped or replaced: ${context}`);
    }
    return receipt;
  }

  /**
   * Hỗ trợ thực thi tuần tự các giao dịch để tránh xung đột nonce ở mức provider
   */
  private async executeLocked<T>(task: () => Promise<T>): Promise<T> {
    const resultPromise = this.nonceLock.then(async () => {
      try {
        return await task();
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : String(error);
        this.logger.error(`Blockchain task failed: ${message}`);
        // Nếu lỗi liên quan đến nonce, reset NonceManager để lấy lại trạng thái từ chain
        if (
          message.includes('nonce') &&
          this.signer instanceof ethers.NonceManager
        ) {
          this.signer.reset();
        }
        throw error;
      }
    });

    // Cập nhật lock để transaction tiếp theo phải đợi cái này xong (dù thành công hay thất bại)
    this.nonceLock = (async () => {
      try {
        await resultPromise;
      } catch {
        // Ignore error, just reset lock
      }
    })();
    return resultPromise;
  }

  /**
   * Store a record hash on chain for integrity verification
   */
  async storeRecordHash(
    recordId: string | number | bigint,
    dataHash: string,
  ): Promise<string> {
    return this.executeLocked(async () => {
      const tx = (await this.contract.storeRecordHash(
        this.toChainId(recordId),
        dataHash,
      )) as ethers.ContractTransactionResponse;
      const receipt = this.unwrapReceipt(await tx.wait(), 'storeRecordHash');
      this.logger.log(`Record hash stored: txHash=${receipt.hash}`);
      return receipt.hash;
    });
  }

  /**
   * Verify a record hash against what's on chain
   */
  async verifyRecordHash(
    recordId: string | number | bigint,
    dataHash: string,
  ): Promise<boolean> {
    try {
      const chainId = this.toChainId(recordId);
      const result = (await this.contract.verifyRecordHash(
        chainId,
        dataHash,
      )) as boolean;

      this.logger.log(
        `Verifying record hash: id=${recordId}, chainId=${chainId}, hash=${dataHash}, result=${result}`,
      );

      return result;
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Failed to verify record hash: ${message}`);
      return false;
    }
  }

  /**
   * Read record hash from chain if contract exposes a getter.
   * Some contract versions don't expose this in ABI, so we probe common names.
   */
  async getRecordHash(recordId: string | number | bigint): Promise<string> {
    const chainId = this.toChainId(recordId);
    const hash = await this.readHashFromContract(chainId, [
      'getRecordHash',
      'recordHashes',
      'recordHashById',
    ]);
    return hash ?? '';
  }

  /**
   * Store prescription hash on chain
   */
  async storePrescriptionHash(
    prescriptionId: string | number | bigint,
    dataHash: string,
  ): Promise<string> {
    return this.executeLocked(async () => {
      const tx = (await this.contract.storePrescriptionHash(
        this.toChainId(prescriptionId),
        dataHash,
      )) as ethers.ContractTransactionResponse;
      const receipt = this.unwrapReceipt(
        await tx.wait(),
        'storePrescriptionHash',
      );
      this.logger.log(`Prescription hash stored: txHash=${receipt.hash}`);
      return receipt.hash;
    });
  }

  /**
   * Read prescription hash from chain if contract exposes a getter.
   */
  async getPrescriptionHash(
    prescriptionId: string | number | bigint,
  ): Promise<string> {
    const chainId = this.toChainId(prescriptionId);
    const hash = await this.readHashFromContract(chainId, [
      'getPrescriptionHash',
      'prescriptionHashes',
      'prescriptionHashById',
    ]);
    return hash ?? '';
  }

  /**
   * Mark prescription as dispensed on chain
   */
  async markPrescriptionDispensed(
    prescriptionId: string | number | bigint,
  ): Promise<string> {
    return this.executeLocked(async () => {
      const tx = (await this.contract.markPrescriptionDispensed(
        this.toChainId(prescriptionId),
      )) as ethers.ContractTransactionResponse;
      const receipt = this.unwrapReceipt(
        await tx.wait(),
        'markPrescriptionDispensed',
      );
      this.logger.log(
        `Prescription marked as dispensed: txHash=${receipt.hash}`,
      );
      return receipt.hash;
    });
  }

  /**
   * Check if prescription is dispensed on chain
   */
  async isPrescriptionDispensed(
    prescriptionId: string | number | bigint,
  ): Promise<boolean> {
    try {
      const chainId = this.toChainId(prescriptionId);
      return (await this.contract.isPrescriptionDispensed(chainId)) as boolean;
    } catch {
      return false;
    }
  }

  /**
   * Get patient's nonce from the blockchain
   */
  async getNonce(patientAddress: string): Promise<bigint> {
    this.assertAddress(patientAddress, 'patientAddress');
    try {
      return (await this.contract.nonces(patientAddress)) as bigint;
    } catch (error) {
      this.logger.error(`Failed to fetch nonce for ${patientAddress}: ${error.message}`);
      return 0n;
    }
  }

  /**
   * Grant access from patient to doctor (called by backend signer with patient signature)
   */
  async grantAccess(
    patientAddress: string,
    doctorAddress: string,
    scope: number,
    expiresAt: number,
    nonce: number,
    signature: string,
  ): Promise<string> {
    this.assertAddress(patientAddress, 'patientAddress');
    this.assertAddress(doctorAddress, 'doctorAddress');

    return this.executeLocked(async () => {
      const tx = (await this.contract.grantAccessForWithSig(
        patientAddress,
        doctorAddress,
        scope,
        expiresAt,
        nonce,
        signature,
      )) as ethers.ContractTransactionResponse;
      const receipt = this.unwrapReceipt(await tx.wait(), 'grantAccess');
      this.logger.log(
        `Access granted with signature: patient=${patientAddress}, doctor=${doctorAddress}`,
      );
      return receipt.hash;
    });
  }

  async revokeAccess(
    patientAddress: string,
    doctorAddress: string,
    nonce: number,
    signature: string,
  ): Promise<string> {
    this.assertAddress(patientAddress, 'patientAddress');
    this.assertAddress(doctorAddress, 'doctorAddress');

    return this.executeLocked(async () => {
      const tx = (await this.contract.revokeAccessForWithSig(
        patientAddress,
        doctorAddress,
        nonce,
        signature,
      )) as ethers.ContractTransactionResponse;
      const receipt = this.unwrapReceipt(await tx.wait(), 'revokeAccess');
      this.logger.log(
        `Access revoked with signature: patient=${patientAddress}, doctor=${doctorAddress}`,
      );
      return receipt.hash;
    });
  }

  /**
   * Check access permission on chain
   */
  async checkAccess(
    patientAddress: string,
    doctorAddress: string,
  ): Promise<boolean> {
    try {
      this.assertAddress(patientAddress, 'patientAddress');
      this.assertAddress(doctorAddress, 'doctorAddress');
      return (await this.contract.hasAccess(
        patientAddress,
        doctorAddress,
      )) as boolean;
    } catch {
      return false;
    }
  }

  /**
   * Emit an audit event on chain
   */
  async emitAuditEvent(action: string, dataHash: string): Promise<string> {
    return this.executeLocked(async () => {
      try {
        const tx = (await this.contract.emitAuditEvent(
          action,
          dataHash,
        )) as ethers.ContractTransactionResponse;
        const receipt = this.unwrapReceipt(await tx.wait(), 'emitAuditEvent');
        return receipt.hash;
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : String(error);
        this.logger.error(`Failed to emit audit event: ${message}`);
        // Non-critical — don't throw, just log
        return '';
      }
    });
  }

  /**
   * Compute SHA-256 hash of data for chain storage
   */
  computeHash(data: string): string {
    return `0x${createHash('sha256').update(data).digest('hex')}`;
  }

  /**
   * Convert DB UUID/string IDs into deterministic uint256 keys for the contract.
   */
  toChainId(id: string | number | bigint): bigint {
    if (typeof id === 'bigint') return id;
    if (typeof id === 'number') return BigInt(id);
    if (/^\d+$/.test(id)) return BigInt(id);
    return BigInt(ethers.keccak256(ethers.toUtf8Bytes(id)));
  }

  private assertAddress(address: string, field: string): void {
    if (!ethers.isAddress(address)) {
      throw new Error(`${field} is not a valid EVM address`);
    }
  }

  private async readHashFromContract(
    chainId: bigint,
    candidates: string[],
  ): Promise<string | null> {
    type ContractMethod = (id: bigint) => Promise<unknown>;
    type ContractWithMethods = Record<string, ContractMethod>;

    for (const methodName of candidates) {
      const contractMethods = this.contract as unknown as ContractWithMethods;
      const method = contractMethods[methodName];
      if (typeof method !== 'function') continue;

      try {
        const value = await method(chainId);
        if (
          typeof value === 'string' &&
          value.startsWith('0x') &&
          value !== ethers.ZeroHash
        ) {
          return value;
        }
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : String(error);
        this.logger.warn(
          `Failed reading hash via ${methodName}(${chainId}): ${message}`,
        );
      }
    }

    this.logger.warn(
      `No readable on-chain hash getter found for id=${chainId.toString()}`,
    );
    return null;
  }
}
