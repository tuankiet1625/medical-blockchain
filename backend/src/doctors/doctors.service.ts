import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface UpdateDoctorDto {
  fullName?: string;
  licenseNumber?: string;
  specialty?: string;
  facilityId?: string;
  degree?: string;
  experienceYears?: number;
}

@Injectable()
export class DoctorsService {
  constructor(private prisma: PrismaService) {}

  async findAll(page = 1, limit = 20) {
    const skip = (page - 1) * limit;
    const [doctors, total] = await Promise.all([
      this.prisma.doctor.findMany({
        skip,
        take: limit,
        include: {
          user: { select: { email: true, didAddress: true } },
          facility: { select: { name: true, type: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.doctor.count(),
    ]);
    return { data: doctors, total, page, limit };
  }

  async findById(id: string) {
    const doctor = await this.prisma.doctor.findUnique({
      where: { id },
      include: {
        user: { select: { email: true, didAddress: true } },
        facility: true,
      },
    });
    if (!doctor) throw new NotFoundException('Doctor not found');
    return doctor;
  }

  async findByUserId(userId: string) {
    const doctor = await this.prisma.doctor.findUnique({
      where: { userId },
      include: {
        user: { select: { email: true, didAddress: true } },
        facility: true,
      },
    });
    if (!doctor) throw new NotFoundException('Doctor profile not found');
    return doctor;
  }

  async update(id: string, data: UpdateDoctorDto) {
    return this.prisma.doctor.update({ where: { id }, data });
  }
}
