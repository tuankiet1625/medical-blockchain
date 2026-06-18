import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ConsentsService } from '../consents/consents.service';

export interface UpdatePatientDto {
  fullName?: string;
  dateOfBirth?: Date;
  gender?: 'MALE' | 'FEMALE' | 'OTHER';
  nationalId?: string;
  insuranceNumber?: string;
  bloodType?: string;
  phone?: string;
  address?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
}

@Injectable()
export class PatientsService {
  constructor(
    private prisma: PrismaService,
    private consentsService: ConsentsService,
  ) {}

  async findAll(page = 1, limit = 20) {
    const skip = (page - 1) * limit;
    const [patients, total] = await Promise.all([
      this.prisma.patient.findMany({
        skip,
        take: limit,
        include: {
          user: { select: { email: true, role: true, didAddress: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.patient.count(),
    ]);
    return { data: patients, total, page, limit };
  }

  async findById(
    id: string,
    audit?: { userId: string; role: string; patientId?: string },
  ) {
    if (audit) {
      if (audit.role === 'PATIENT' && audit.patientId !== id) {
        throw new ForbiddenException('Bạn chỉ có thể xem hồ sơ của chính mình');
      }
      if (audit.role === 'DOCTOR') {
        const hasAccess = await this.consentsService.checkAccess(
          id,
          audit.userId,
        );
        if (!hasAccess) {
          throw new ForbiddenException(
            'Bạn chưa được cấp quyền để xem thông tin bệnh nhân này',
          );
        }
      }
    }
    const patient = await this.prisma.patient.findUnique({
      where: { id },
      include: {
        user: { select: { email: true, role: true, didAddress: true } },
        allergies: true,
        chronicDiseases: true,
        surgeries: true,
        medicalRecords: {
          include: { visits: { orderBy: { visitDate: 'desc' }, take: 5 } },
        },
      },
    });
    if (!patient) throw new NotFoundException('Patient not found');
    return patient;
  }

  async findByUserId(userId: string) {
    const patient = await this.prisma.patient.findUnique({
      where: { userId },
      include: {
        user: { select: { email: true, role: true, didAddress: true } },
        allergies: true,
        chronicDiseases: true,
        medicalRecords: true,
      },
    });
    if (!patient) throw new NotFoundException('Patient profile not found');
    return patient;
  }

  async update(id: string, data: UpdatePatientDto) {
    return this.prisma.patient.update({
      where: { id },
      data,
    });
  }
}
