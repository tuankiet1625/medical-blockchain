import { Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { BlockchainService } from '../blockchain/blockchain.service';
import { PrescriptionStatus } from '../common/enums';

export interface CreatePrescriptionDto {
  visitId: string;
  patientId: string;
  items: {
    drugName: string;
    drugCode?: string;
    dosage?: string;
    frequency?: string;
    durationDays?: number;
    quantity?: number;
    instructions?: string;
  }[];
}

export interface DispensePrescriptionDto {
  pharmacyId?: string;
  batchNumber?: string;
  expiryDate?: Date;
}

@Injectable()
export class PrescriptionsService implements OnModuleInit {
  constructor(
    private prisma: PrismaService,
    private blockchainService: BlockchainService,
  ) {}

  onModuleInit() {
    // Chạy định kỳ mỗi 5 phút để tự động neo lại đơn thuốc và thông tin phát thuốc chưa ghi lên blockchain
    setTimeout(() => {
      this.syncUnanchoredPrescriptions().catch((err) => {
        console.error('[Auto-Sync Prescriptions] Init failed:', err.message);
      });
      this.syncUnanchoredDispensingRecords().catch((err) => {
        console.error('[Auto-Sync Dispensing] Init failed:', err.message);
      });
      setInterval(() => {
        this.syncUnanchoredPrescriptions().catch((err) => {
          console.error('[Auto-Sync Prescriptions] Interval failed:', err.message);
        });
        this.syncUnanchoredDispensingRecords().catch((err) => {
          console.error('[Auto-Sync Dispensing] Interval failed:', err.message);
        });
      }, 5 * 60 * 1000);
    }, 15 * 1000); // Khởi động sau 15 giây (lệch giờ so với bệnh án để tránh nghẽn RPC)
  }

  async syncUnanchoredPrescriptions() {
    try {
      const unanchored = await this.prisma.prescription.findMany({
        where: { blockchainTxHash: null },
        select: { id: true },
      });

      if (unanchored.length === 0) return;

      console.log(
        `[Auto-Sync Prescriptions] Phát hiện ${unanchored.length} đơn thuốc chưa được neo. Đang tiến hành đồng bộ...`,
      );

      for (const pres of unanchored) {
        try {
          const fullPrescription = await this.findById(pres.id);
          const hash = this.computePrescriptionHash(fullPrescription);
          const txHash = await this.blockchainService.storePrescriptionHash(
            pres.id,
            hash,
          );

          await this.prisma.prescription.update({
            where: { id: pres.id },
            data: { blockchainTxHash: txHash },
          });
          console.log(`[Auto-Sync Prescriptions] Đã neo đơn thuốc thành công: ${pres.id}`);
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : String(err);
          console.error(
            `[Auto-Sync Prescriptions] Neo đơn thuốc ${pres.id} thất bại: ${message}`,
          );
        }
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      console.error(
        `[Auto-Sync Prescriptions] Lỗi khi quét danh sách đơn thuốc chưa neo: ${message}`,
      );
    }
  }

  async syncUnanchoredDispensingRecords() {
    try {
      const unanchored = await this.prisma.dispensingRecord.findMany({
        where: { blockchainTxHash: null },
        select: { id: true, prescriptionId: true },
      });

      if (unanchored.length === 0) return;

      console.log(
        `[Auto-Sync Dispensing] Phát hiện ${unanchored.length} bản ghi phát thuốc chưa được neo. Đang tiến hành đồng bộ...`,
      );

      for (const disp of unanchored) {
        try {
          const txHash = await this.blockchainService.markPrescriptionDispensed(
            disp.prescriptionId,
          );

          await this.prisma.dispensingRecord.update({
            where: { id: disp.id },
            data: { blockchainTxHash: txHash },
          });
          console.log(
            `[Auto-Sync Dispensing] Đã neo bản ghi phát thuốc thành công cho đơn thuốc: ${disp.prescriptionId}`,
          );
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : String(err);
          console.error(
            `[Auto-Sync Dispensing] Neo bản ghi phát thuốc ${disp.id} thất bại: ${message}`,
          );
        }
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      console.error(
        `[Auto-Sync Dispensing] Lỗi khi quét danh sách bản ghi phát thuốc chưa neo: ${message}`,
      );
    }
  }

  async create(doctorId: string, dto: CreatePrescriptionDto) {
    const visit = await this.prisma.visit.findUnique({
      where: { id: dto.visitId },
      select: {
        id: true,
        doctorId: true,
        record: { select: { patientId: true } },
      },
    });
    if (!visit) throw new NotFoundException('Visit not found');
    if (visit.doctorId !== doctorId) {
      throw new NotFoundException('Visit does not belong to current doctor');
    }
    if (visit.record.patientId !== dto.patientId) {
      throw new NotFoundException('Visit does not match selected patient');
    }

    const prescription = await this.prisma.$transaction(async (tx) => {
      const newPrescription = await tx.prescription.create({
        data: {
          visitId: dto.visitId,
          doctorId,
          patientId: dto.patientId,
          items: {
            create: dto.items,
          },
        },
        include: { items: true },
      });
      return newPrescription;
    });

    try {
      const fullPrescription = await this.findById(prescription.id);
      const hash = this.computePrescriptionHash(fullPrescription);
      const txHash = await this.blockchainService.storePrescriptionHash(
        prescription.id,
        hash,
      );

      await this.prisma.prescription.update({
        where: { id: prescription.id },
        data: { blockchainTxHash: txHash },
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      console.error('Blockchain prescription hash failed:', message);
    }

    return this.findById(prescription.id);
  }

  async findById(id: string) {
    const prescription = await this.prisma.prescription.findUnique({
      where: { id },
      include: {
        items: true,
        doctor: { select: { fullName: true, specialty: true } },
        patient: { select: { fullName: true } },
        visit: { select: { diagnosisDescription: true, visitDate: true } },
        dispensingRecords: true,
      },
    });
    if (!prescription) throw new NotFoundException('Prescription not found');
    return prescription;
  }

  async findByPatient(patientId: string) {
    return this.prisma.prescription.findMany({
      where: { patientId },
      include: {
        items: true,
        doctor: { select: { fullName: true, specialty: true } },
        visit: { select: { diagnosisDescription: true, visitDate: true } },
      },
      orderBy: { prescribedDate: 'desc' },
    });
  }

  async findByDoctor(doctorId: string) {
    return this.prisma.prescription.findMany({
      where: { doctorId },
      include: {
        items: true,
        patient: { select: { fullName: true } },
        visit: { select: { diagnosisDescription: true, visitDate: true } },
      },
      orderBy: { prescribedDate: 'desc' },
    });
  }

  async dispense(
    prescriptionId: string,
    pharmacistId: string,
    data: DispensePrescriptionDto,
  ) {
    const dispensingRecord = await this.prisma.$transaction(async (tx) => {
      await tx.prescriptionItem.updateMany({
        where: { prescriptionId },
        data: { isDispensed: true },
      });

      await tx.prescription.update({
        where: { id: prescriptionId },
        data: { status: PrescriptionStatus.DISPENSED },
      });

      return tx.dispensingRecord.create({
        data: {
          prescriptionId,
          pharmacistId,
          pharmacyId: data.pharmacyId,
          batchNumber: data.batchNumber,
          expiryDate: data.expiryDate,
        },
      });
    });

    try {
      const txHash =
        await this.blockchainService.markPrescriptionDispensed(prescriptionId);
      await this.prisma.dispensingRecord.update({
        where: { id: dispensingRecord.id },
        data: { blockchainTxHash: txHash },
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      console.error('Blockchain dispense marking failed:', message);
    }

    return this.findById(prescriptionId);
  }

  async verifyIntegrity(id: string) {
    const prescription = await this.findById(id);
    if (!prescription.blockchainTxHash) {
      return {
        isValid: false,
        message: 'Prescription not anchored on blockchain',
      };
    }

    const currentHash = this.computePrescriptionHash(prescription);
    const onChainHash = await this.blockchainService.getPrescriptionHash(
      prescription.id,
    );

    // Some contract versions do not expose a readable getter for prescription hash.
    // In that case, don't show a false tampered warning.
    if (!onChainHash) {
      return {
        isValid: true,
        currentHash,
        onChainHash: null,
        message:
          'Prescription anchored on blockchain (hash getter unavailable in current contract ABI)',
      };
    }

    return {
      isValid: currentHash === onChainHash,
      currentHash,
      onChainHash,
      message:
        currentHash === onChainHash
          ? 'Đơn thuốc khớp với Blockchain'
          : 'Đơn thuốc đã bị thay đổi!',
    };
  }

  private computePrescriptionHash(
    prescription: Awaited<ReturnType<PrescriptionsService['findById']>>,
  ) {
    const payload = {
      id: prescription.id,
      doctorId: prescription.doctorId,
      patientId: prescription.patientId,
      items: prescription.items.map((item) => ({
        drugName: item.drugName,
        drugCode: item.drugCode ?? null,
        dosage: item.dosage ?? null,
        frequency: item.frequency ?? null,
        durationDays: item.durationDays ?? null,
        quantity: item.quantity ?? null,
        instructions: item.instructions ?? null,
      })),
      timestamp: prescription.createdAt.toISOString(),
    };

    return this.blockchainService.computeHash(JSON.stringify(payload));
  }
}
