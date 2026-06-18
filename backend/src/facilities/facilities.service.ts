import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { FacilityType } from '../common/enums';

export interface CreateFacilityDto {
  name: string;
  type: FacilityType;
  address?: string;
  licenseNumber?: string;
  contactPhone?: string;
}

export interface UpdateFacilityDto {
  name?: string;
  type?: FacilityType;
  address?: string;
  licenseNumber?: string;
  contactPhone?: string;
  isVerified?: boolean;
}

@Injectable()
export class FacilitiesService {
  constructor(private prisma: PrismaService) {}

  async create(data: CreateFacilityDto) {
    return this.prisma.facility.create({ data });
  }

  async findAll(page = 1, limit = 20) {
    const skip = (page - 1) * limit;
    const [facilities, total] = await Promise.all([
      this.prisma.facility.findMany({
        skip,
        take: limit,
        include: { _count: { select: { doctors: true } } },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.facility.count(),
    ]);
    return { data: facilities, total, page, limit };
  }

  async findById(id: string) {
    const facility = await this.prisma.facility.findUnique({
      where: { id },
      include: {
        doctors: {
          include: { user: { select: { email: true } } },
        },
      },
    });
    if (!facility) throw new NotFoundException('Facility not found');
    return facility;
  }

  async update(id: string, data: UpdateFacilityDto) {
    return this.prisma.facility.update({ where: { id }, data });
  }
}
