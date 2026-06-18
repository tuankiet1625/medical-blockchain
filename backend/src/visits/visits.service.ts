import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { BlockchainService } from '../blockchain/blockchain.service';
import { VisitType } from '../common/enums';

export interface CreateVisitDto {
  patientId: string;
  recordId?: string;
  facilityId?: string;
  visitType?: VisitType;
  chiefComplaint?: string;
  diagnosisCode?: string;
  diagnosisDescription?: string;
  treatmentPlan?: string;
  notes?: string;
  vitalSigns?: {
    temperature?: number;
    bloodPressureSystolic?: number;
    bloodPressureDiastolic?: number;
    heartRate?: number;
    respiratoryRate?: number;
    oxygenSaturation?: number;
    weight?: number;
    height?: number;
  };
}

@Injectable()
export class VisitsService {
  constructor(
    private prisma: PrismaService,
    private blockchainService: BlockchainService,
  ) {}

  async create(doctorId: string, dto: CreateVisitDto) {
    let medicalRecord;
    if (dto.recordId) {
      medicalRecord = await this.prisma.medicalRecord.findUnique({
        where: { id: dto.recordId },
      });
      if (!medicalRecord) {
        throw new NotFoundException('Medical record not found');
      }
      if (medicalRecord.patientId !== dto.patientId) {
        throw new NotFoundException('Medical record does not belong to patient');
      }
    } else {
      medicalRecord = await this.prisma.medicalRecord.findFirst({
        where: { patientId: dto.patientId },
      });
      if (!medicalRecord) {
        medicalRecord = await this.prisma.medicalRecord.create({
          data: { patientId: dto.patientId },
        });
      }
    }

    const visit = await this.prisma.$transaction(async (tx) => {
      const newVisit = await tx.visit.create({
        data: {
          recordId: medicalRecord.id,
          doctorId,
          facilityId: dto.facilityId,
          visitType: dto.visitType || VisitType.OUTPATIENT,
          chiefComplaint: dto.chiefComplaint,
          diagnosisCode: dto.diagnosisCode,
          diagnosisDescription: dto.diagnosisDescription,
          treatmentPlan: dto.treatmentPlan,
          notes: dto.notes,
        },
      });

      if (dto.vitalSigns) {
        await tx.vitalSign.create({
          data: {
            visitId: newVisit.id,
            ...dto.vitalSigns,
          },
        });
      }

      return newVisit;
    });

    try {
      const fullVisit = await this.findById(visit.id);
      const hash = this.computeVisitHash(fullVisit);
      const txHash = await this.blockchainService.storeRecordHash(visit.id, hash);

      await this.prisma.visit.update({
        where: { id: visit.id },
        data: { blockchainTxHash: txHash },
      });
    } catch (error) {
      console.error('Blockchain hash storage failed:', error);
    }

    // Visit data changes the parent medical record snapshot.
    // Re-anchor the parent record to keep record integrity status in sync.
    await this.anchorParentMedicalRecord(medicalRecord.id);

    return this.findById(visit.id);
  }

  async findByPatient(patientId: string) {
    const record = await this.prisma.medicalRecord.findFirst({
      where: { patientId },
    });
    if (!record) return [];

    return this.prisma.visit.findMany({
      where: { recordId: record.id },
      include: {
        doctor: { select: { fullName: true, specialty: true } },
        facility: { select: { name: true } },
        vitalSigns: true,
        prescriptions: {
          include: { items: true },
        },
      },
      orderBy: { visitDate: 'desc' },
    });
  }

  async findById(id: string) {
    const visit = await this.prisma.visit.findUnique({
      where: { id },
      include: {
        doctor: {
          select: { fullName: true, specialty: true, id: true },
        },
        facility: { select: { name: true, id: true } },
        vitalSigns: true,
        prescriptions: {
          include: { items: true },
        },
        record: {
          include: {
            patient: {
              select: { fullName: true, id: true, bloodType: true },
            },
          },
        },
      },
    });
    if (!visit) throw new NotFoundException('Visit not found');
    return visit;
  }

  async findByDoctor(doctorId: string) {
    return this.prisma.visit.findMany({
      where: { doctorId },
      include: {
        record: {
          include: {
            patient: { select: { fullName: true, id: true } },
          },
        },
        facility: { select: { name: true } },
        vitalSigns: true,
      },
      orderBy: { visitDate: 'desc' },
    });
  }

  async verifyIntegrity(id: string) {
    const visit = await this.findById(id);
    if (!visit.blockchainTxHash) {
      return { isValid: false, message: 'Visit not anchored on blockchain' };
    }

    const currentHash = this.computeVisitHash(visit);
    const isValid = await this.blockchainService.verifyRecordHash(
      visit.id,
      currentHash,
    );
    const onChainHash = await this.blockchainService.getRecordHash(visit.id);

    return {
      isValid,
      currentHash,
      onChainHash: onChainHash || null,
      message: isValid
        ? 'Dữ liệu khớp hoàn toàn với Blockchain'
        : 'Dữ liệu đã bị thay đổi so với bản gốc trên Blockchain!',
    };
  }

  private computeVisitHash(visit: Awaited<ReturnType<VisitsService['findById']>>) {
    const vitalSigns = visit.vitalSigns?.[0];

    const payload = {
      visitId: visit.id,
      doctorId: visit.doctorId,
      patientId: visit.record.patientId,
      facilityId: visit.facilityId,
      visitType: visit.visitType,
      chiefComplaint: visit.chiefComplaint,
      diagnosisCode: visit.diagnosisCode,
      diagnosisDescription: visit.diagnosisDescription,
      treatmentPlan: visit.treatmentPlan,
      notes: visit.notes,
      vitalSigns: vitalSigns
        ? {
            temperature: vitalSigns.temperature,
            bloodPressureSystolic: vitalSigns.bloodPressureSystolic,
            bloodPressureDiastolic: vitalSigns.bloodPressureDiastolic,
            heartRate: vitalSigns.heartRate,
            respiratoryRate: vitalSigns.respiratoryRate,
            oxygenSaturation: vitalSigns.oxygenSaturation,
            weight: vitalSigns.weight,
            height: vitalSigns.height,
          }
        : null,
      timestamp: visit.createdAt.toISOString(),
    };

    return this.blockchainService.computeHash(JSON.stringify(payload));
  }

  private async anchorParentMedicalRecord(recordId: string) {
    try {
      const record = await this.prisma.medicalRecord.findUnique({
        where: { id: recordId },
        include: {
          visits: {
            select: {
              id: true,
              visitDate: true,
              diagnosisCode: true,
              diagnosisDescription: true,
              treatmentPlan: true,
              notes: true,
            },
            orderBy: { visitDate: 'asc' },
          },
          attachments: {
            select: {
              id: true,
              fileName: true,
              ipfsCid: true,
              blockchainHash: true,
            },
            orderBy: { createdAt: 'asc' },
          },
        },
      });
      if (!record) return;

      const recordHash = this.blockchainService.computeHash(
        JSON.stringify({
          id: record.id,
          patientId: record.patientId,
          createdByDoctorId: record.createdByDoctorId,
          facilityId: record.facilityId,
          title: record.title,
          diagnosisCode: record.diagnosisCode,
          diagnosisDescription: record.diagnosisDescription,
          notes: record.notes,
          visits: record.visits,
          attachments: record.attachments,
          createdAt: record.createdAt.toISOString(),
        }),
      );

      const recordTxHash = await this.blockchainService.storeRecordHash(
        record.id,
        recordHash,
      );

      await this.prisma.medicalRecord.update({
        where: { id: record.id },
        data: {
          blockchainHash: recordHash,
          blockchainTxHash: recordTxHash,
        },
      });
    } catch (error) {
      // Non-blocking: visit creation should still succeed if record re-anchor fails
      console.error(
        `Failed to re-anchor parent medical record ${recordId}:`,
        error,
      );
    }
  }
}
