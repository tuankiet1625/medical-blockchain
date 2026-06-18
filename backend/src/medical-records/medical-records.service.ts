import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { BlockchainService } from '../blockchain/blockchain.service';
import { IpfsService } from '../ipfs/ipfs.service';
import { AuditService } from '../audit/audit.service';
import { AuditAction, VisitType } from '../common/enums';
import { ConsentsService } from '../consents/consents.service';

export interface CreateMedicalRecordDto {
  patientId: string;
  facilityId?: string;
  title?: string;
  diagnosisCode?: string;
  diagnosisDescription?: string;
  notes?: string;
  initialVisit?: {
    visitType?: VisitType;
    chiefComplaint?: string;
    diagnosisCode?: string;
    diagnosisDescription?: string;
    treatmentPlan?: string;
    notes?: string;
  };
}

export interface UpdateMedicalRecordDto {
  facilityId?: string | null;
  title?: string | null;
  diagnosisCode?: string | null;
  diagnosisDescription?: string | null;
  notes?: string | null;
}

export interface MedicalRecordQuery {
  patientId?: string;
  doctorId?: string;
  facilityId?: string;
  dateFrom?: string;
  dateTo?: string;
  q?: string;
  page?: number;
  limit?: number;
}

interface AuditContext {
  userId?: string;
  role?: string;
  patientId?: string;
  ipAddress?: string;
  userAgent?: string;
}

@Injectable()
export class MedicalRecordsService implements OnModuleInit {
  constructor(
    private prisma: PrismaService,
    private blockchainService: BlockchainService,
    private ipfsService: IpfsService,
    private auditService: AuditService,
    private consentsService: ConsentsService,
  ) {}

  onModuleInit() {
    // Chạy định kỳ mỗi 5 phút để tự động neo lại các bệnh án chưa được ghi lên blockchain
    setTimeout(() => {
      this.syncUnanchoredRecords().catch((err) => {
        console.error('[Auto-Sync Records] Init failed:', err.message);
      });
      setInterval(() => {
        this.syncUnanchoredRecords().catch((err) => {
          console.error('[Auto-Sync Records] Interval failed:', err.message);
        });
      }, 5 * 60 * 1000);
    }, 10 * 1000); // Khởi động sau 10 giây để tránh nghẽn RPC lúc NestJS boot
  }

  async syncUnanchoredRecords() {
    try {
      const unanchored = await this.prisma.medicalRecord.findMany({
        where: {
          OR: [
            { blockchainHash: null },
            { blockchainTxHash: null },
          ],
        },
        select: { id: true },
      });

      if (unanchored.length === 0) return;

      console.log(
        `[Auto-Sync Records] Phát hiện ${unanchored.length} hồ sơ bệnh án chưa được neo. Đang tiến hành đồng bộ...`,
      );

      for (const rec of unanchored) {
        try {
          await this.anchorRecord(rec.id);
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : String(err);
          console.error(
            `[Auto-Sync Records] Neo bệnh án ${rec.id} thất bại: ${message}`,
          );
        }
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error);
      console.error(
        `[Auto-Sync Records] Lỗi khi quét danh sách bệnh án chưa neo: ${message}`,
      );
    }
  }

  async create(
    doctorId: string,
    dto: CreateMedicalRecordDto,
    audit: AuditContext,
  ) {
    const patient = await this.prisma.patient.findUnique({
      where: { id: dto.patientId },
    });
    if (!patient) throw new NotFoundException('Patient not found');

    if (audit.role === 'DOCTOR' && audit.userId) {
      const hasAccess = await this.consentsService.checkAccess(
        dto.patientId,
        audit.userId,
      );
      if (!hasAccess) {
        throw new ForbiddenException(
          'Bạn chưa được cấp quyền để tạo hồ sơ cho bệnh nhân này',
        );
      }
    }

    const record = await this.prisma.$transaction(async (tx) => {
      const newRecord = await tx.medicalRecord.create({
        data: {
          patientId: dto.patientId,
          createdByDoctorId: doctorId,
          facilityId: dto.facilityId,
          title: dto.title,
          diagnosisCode: dto.diagnosisCode,
          diagnosisDescription: dto.diagnosisDescription,
          notes: dto.notes,
        },
      });

      if (dto.initialVisit) {
        await tx.visit.create({
          data: {
            recordId: newRecord.id,
            doctorId,
            facilityId: dto.facilityId,
            visitType: dto.initialVisit.visitType || VisitType.OUTPATIENT,
            chiefComplaint: dto.initialVisit.chiefComplaint,
            diagnosisCode: dto.initialVisit.diagnosisCode || dto.diagnosisCode,
            diagnosisDescription:
              dto.initialVisit.diagnosisDescription || dto.diagnosisDescription,
            treatmentPlan: dto.initialVisit.treatmentPlan,
            notes: dto.initialVisit.notes,
          },
        });
      }

      return newRecord;
    });

    await this.anchorRecord(record.id);
    await this.writeAudit(
      AuditAction.CREATE,
      'medical_records',
      record.id,
      audit,
    );

    // Auto-export to IPFS in the background
    this.exportAndUploadToIpfs(record.id, audit).catch((err) => {
      console.error(`[Auto-IPFS] Failed to export record ${record.id}:`, err);
    });

    return this.findById(record.id, audit);
  }

  async update(
    id: string,
    doctorId: string,
    dto: UpdateMedicalRecordDto,
    audit: AuditContext,
  ) {
    const existing = await this.prisma.medicalRecord.findUnique({
      where: { id },
      select: { id: true, createdByDoctorId: true, patientId: true },
    });
    if (!existing) throw new NotFoundException('Medical record not found');
    if (existing.createdByDoctorId && existing.createdByDoctorId !== doctorId) {
      throw new ForbiddenException(
        'Only the creator doctor can update this record',
      );
    }

    if (audit.role === 'DOCTOR' && audit.userId) {
      const hasAccess = await this.consentsService.checkAccess(
        existing.patientId,
        audit.userId,
      );
      if (!hasAccess) {
        throw new ForbiddenException(
          'Bạn chưa được cấp quyền để cập nhật hồ sơ cho bệnh nhân này',
        );
      }
    }

    await this.prisma.medicalRecord.update({
      where: { id },
      data: dto,
    });

    await this.anchorRecord(id);
    await this.writeAudit(AuditAction.UPDATE, 'medical_records', id, audit);

    // Keep update response consistent with latest snapshot:
    // try exporting to IPFS immediately after re-anchoring.
    // Do not fail update if IPFS is temporarily unavailable.
    try {
      await this.exportAndUploadToIpfs(id, audit);
    } catch (err) {
      console.error(`[Auto-IPFS] Failed to export record ${id}:`, err);
    }

    return this.findById(id, audit);
  }

  async findAll(query: MedicalRecordQuery, audit: AuditContext) {
    const page = Math.max(query.page || 1, 1);
    const limit = Math.min(Math.max(query.limit || 20, 1), 100);
    const skip = (page - 1) * limit;

    const where = this.buildWhere(query);
    const [records, total] = await Promise.all([
      this.prisma.medicalRecord.findMany({
        where,
        skip,
        take: limit,
        include: this.summaryInclude(),
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.medicalRecord.count({ where }),
    ]);

    await this.writeAudit(
      AuditAction.VIEW,
      'medical_records',
      undefined,
      audit,
    );

    return { data: records, total, page, limit };
  }

  async findById(id: string, audit: AuditContext) {
    const record = await this.prisma.medicalRecord.findUnique({
      where: { id },
      include: {
        patient: {
          include: {
            user: { select: { didAddress: true, email: true } },
            allergies: true,
            chronicDiseases: true,
            surgeries: true,
          },
        },
        createdByDoctor: {
          select: {
            id: true,
            fullName: true,
            specialty: true,
            licenseNumber: true,
          },
        },
        facility: { select: { id: true, name: true, type: true } },
        visits: {
          include: {
            doctor: { select: { id: true, fullName: true, specialty: true } },
            facility: { select: { id: true, name: true } },
            vitalSigns: true,
            prescriptions: { include: { items: true } },
          },
          orderBy: { visitDate: 'desc' },
        },
        attachments: {
          include: {
            uploadedBy: {
              select: {
                id: true,
                displayName: true,
                didAddress: true,
                role: true,
              },
            },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    if (!record) throw new NotFoundException('Medical record not found');
    if (audit.role === 'PATIENT' && audit.patientId !== record.patientId) {
      throw new ForbiddenException(
        'You can only view your own medical records',
      );
    }

    if (audit.role === 'DOCTOR' && audit.userId) {
      const hasAccess = await this.consentsService.checkAccess(
        record.patientId,
        audit.userId,
      );
      if (!hasAccess) {
        throw new ForbiddenException(
          'Bạn chưa được cấp quyền để xem hồ sơ của bệnh nhân này',
        );
      }
    }

    await this.writeAudit(AuditAction.VIEW, 'medical_records', id, audit);
    return record;
  }

  async uploadAttachment(
    recordId: string,
    file: Express.Multer.File,
    description: string | undefined,
    audit: AuditContext,
  ) {
    const record = await this.prisma.medicalRecord.findUnique({
      where: { id: recordId },
      select: { id: true, patientId: true },
    });
    if (!record) throw new NotFoundException('Medical record not found');

    if (audit.role === 'DOCTOR' && audit.userId) {
      const hasAccess = await this.consentsService.checkAccess(
        record.patientId,
        audit.userId,
      );
      if (!hasAccess) {
        throw new ForbiddenException(
          'Bạn chưa được cấp quyền để đính kèm file cho bệnh nhân này',
        );
      }
    }

    const uploaded = await this.ipfsService.uploadFile(
      file.buffer,
      file.originalname,
    );
    const attachmentHash = this.blockchainService.computeHash(
      JSON.stringify({
        recordId,
        fileName: file.originalname,
        mimeType: file.mimetype,
        fileSize: file.size,
        ipfsCid: uploaded.cid,
        description,
      }),
    );

    const attachment = await this.prisma.medicalRecordAttachment.create({
      data: {
        recordId,
        uploadedById: audit.userId,
        fileName: file.originalname,
        mimeType: file.mimetype,
        fileSize: file.size,
        ipfsCid: uploaded.cid,
        ipfsUrl: uploaded.url,
        description,
        blockchainHash: attachmentHash,
      },
    });

    await this.anchorRecord(recordId);
    await this.writeAudit(
      AuditAction.SHARE,
      'medical_record_attachments',
      attachment.id,
      audit,
    );

    return attachment;
  }

  async verifyIntegrity(id: string) {
    const record = await this.prisma.medicalRecord.findUnique({
      where: { id },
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

    if (!record) throw new NotFoundException('Medical record not found');
    if (!record.blockchainHash) {
      return {
        isValid: false,
        status: 'not_anchored',
        message: 'B?n ghi n�y chua du?c neo (anchor) l�n Blockchain',
      };
    }

    const currentHash = this.blockchainService.computeHash(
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

    if (currentHash !== record.blockchainHash) {
      return {
        isValid: false,
        status: 'database_tampered',
        databaseHash: currentHash,
        storedHash: record.blockchainHash,
        blockchainHash: record.blockchainHash,
        timestamp: new Date().toISOString(),
        message:
          'C?NH B�O: D? li?u trong Database d� b? thay d?i so v?i hash d� luu!',
      };
    }

    const onChainValid = await this.blockchainService.verifyRecordHash(
      record.id,
      currentHash,
    );

    if (!onChainValid) {
      return {
        isValid: false,
        status: 'chain_mismatch',
        databaseHash: currentHash,
        storedHash: record.blockchainHash,
        blockchainHash: record.blockchainHash,
        blockchainTxHash: record.blockchainTxHash,
        timestamp: new Date().toISOString(),
        message:
          'Hash trong cơ sở dữ liệu vẫn đúng với dữ liệu hiện tại, nhưng không khớp với dữ liệu trên blockchain. Điều này thường xảy ra khi Hardhat node hoặc contract đã bị khởi động lại, hoặc địa chỉ contract (CONTRACT_ADDRESS) đang bị sai. Bạn cần ghi lại (anchor lại) dữ liệu sau khi deploy contract mới.',
      };
    }

    return {
      isValid: true,
      status: 'valid',
      databaseHash: currentHash,
      storedHash: record.blockchainHash,
      blockchainHash: record.blockchainHash,
      blockchainTxHash: record.blockchainTxHash,
      timestamp: new Date().toISOString(),
      message: 'D? li?u kh?p v?i hash trong DB v hash trn blockchain',
    };
  }

  async exportAndUploadToIpfs(id: string, audit: AuditContext) {
    const record = await this.prisma.medicalRecord.findUnique({
      where: { id },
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

    if (!record) throw new NotFoundException('Medical record not found');
    if (!record.blockchainHash) {
      throw new Error('Cannot export record: Not anchored to blockchain yet.');
    }

    // Generate strict JSON snapshot identical to anchorRecord
    const recordData = JSON.stringify({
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
    });

    // 1. Upload to IPFS
    const buffer = Buffer.from(recordData, 'utf-8');
    const uploaded = await this.ipfsService.uploadFile(
      buffer,
      `medical_record_${id}.json`,
    );

    // 2. Download from IPFS to verify
    const downloadedBuffer = await this.ipfsService.downloadFile(uploaded.cid);
    const downloadedData = downloadedBuffer.toString('utf-8');

    // 3. Compute hash and compare
    const ipfsHash = this.blockchainService.computeHash(downloadedData);
    const isHashMatch = ipfsHash === record.blockchainHash;

    // Save the snapshot CID to the record's ipfsCid field for the frontend to display
    await this.prisma.medicalRecord.update({
      where: { id },
      data: { ipfsCid: uploaded.cid },
    });

    await this.writeAudit(AuditAction.SHARE, 'medical_records', id, audit);

    return {
      cid: uploaded.cid,
      url: uploaded.url,
      ipfsHash,
      blockchainHash: record.blockchainHash,
      isHashMatch,
      message: isHashMatch
        ? 'Exported successfully. IPFS hash matches blockchain hash perfectly.'
        : 'Warning: IPFS hash does not match blockchain hash!',
    };
  }

  private buildWhere(
    query: MedicalRecordQuery,
  ): Prisma.MedicalRecordWhereInput {
    const where: Prisma.MedicalRecordWhereInput = {};

    if (query.patientId) where.patientId = query.patientId;
    if (query.doctorId) where.createdByDoctorId = query.doctorId;
    if (query.facilityId) where.facilityId = query.facilityId;
    if (query.dateFrom || query.dateTo) {
      where.createdAt = {
        gte: query.dateFrom ? new Date(query.dateFrom) : undefined,
        lte: query.dateTo ? new Date(query.dateTo) : undefined,
      };
    }
    if (query.q) {
      where.OR = [
        { title: { contains: query.q, mode: 'insensitive' } },
        { diagnosisCode: { contains: query.q, mode: 'insensitive' } },
        { diagnosisDescription: { contains: query.q, mode: 'insensitive' } },
        { notes: { contains: query.q, mode: 'insensitive' } },
        { patient: { fullName: { contains: query.q, mode: 'insensitive' } } },
        {
          createdByDoctor: {
            fullName: { contains: query.q, mode: 'insensitive' },
          },
        },
      ];
    }

    return where;
  }

  private summaryInclude() {
    return {
      patient: {
        select: {
          id: true,
          fullName: true,
          dateOfBirth: true,
          gender: true,
          bloodType: true,
        },
      },
      createdByDoctor: {
        select: { id: true, fullName: true, specialty: true },
      },
      facility: { select: { id: true, name: true, type: true } },
      attachments: {
        select: {
          id: true,
          fileName: true,
          mimeType: true,
          ipfsCid: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' as const },
        take: 3,
      },
      visits: {
        select: {
          id: true,
          visitDate: true,
          diagnosisCode: true,
          diagnosisDescription: true,
        },
        orderBy: { visitDate: 'desc' as const },
        take: 3,
      },
    };
  }

  private async anchorRecord(recordId: string) {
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

      const hash = this.blockchainService.computeHash(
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
      const txHash = await this.blockchainService.storeRecordHash(
        record.id,
        hash,
      );

      await this.prisma.medicalRecord.update({
        where: { id: record.id },
        data: { blockchainHash: hash, blockchainTxHash: txHash },
      });
    } catch (error) {
      console.error(
        'Blockchain medical record anchoring failed:',
        error.message,
      );
    }
  }

  private async writeAudit(
    action: AuditAction,
    targetTable: string,
    targetId: string | undefined,
    audit: AuditContext,
  ) {
    await this.auditService.log({
      userId: audit.userId,
      action,
      targetTable,
      targetId,
      ipAddress: audit.ipAddress,
      userAgent: audit.userAgent,
    });
  }
}
