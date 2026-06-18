import {
  Body,
  Controller,
  Get,
  MaxFileSizeValidator,
  Param,
  ParseFilePipe,
  Patch,
  Post,
  Query,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Request } from 'express';
import { MedicalRecordsService } from './medical-records.service';
import type {
  CreateMedicalRecordDto,
  UpdateMedicalRecordDto,
} from './medical-records.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUserProfile } from '../auth/types/authenticated-user.type';

@Controller('medical-records')
@UseGuards(JwtAuthGuard, RolesGuard)
export class MedicalRecordsController {
  constructor(private medicalRecordsService: MedicalRecordsService) {}

  @Post()
  @Roles('DOCTOR')
  create(
    @CurrentUser() user: AuthenticatedUserProfile,
    @Body() dto: CreateMedicalRecordDto,
    @Req() req: Request,
  ) {
    return this.medicalRecordsService.create(user.doctor!.id, dto, {
      userId: user.id,
      role: user.role,
      patientId: user.patient?.id,
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
    });
  }

  @Get()
  @Roles('DOCTOR', 'PATIENT', 'PHARMACIST', 'INSURANCE', 'ADMIN')
  findAll(
    @CurrentUser() user: AuthenticatedUserProfile,
    @Req() req: Request,
    @Query('patientId') patientId?: string,
    @Query('doctorId') doctorId?: string,
    @Query('facilityId') facilityId?: string,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
    @Query('q') q?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.medicalRecordsService.findAll(
      {
        patientId: user.role === 'PATIENT' ? user.patient?.id : patientId,
        doctorId,
        facilityId,
        dateFrom,
        dateTo,
        q,
        page: page ? parseInt(page, 10) : undefined,
        limit: limit ? parseInt(limit, 10) : undefined,
      },
      {
        userId: user.id,
        role: user.role,
        patientId: user.patient?.id,
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
      },
    );
  }

  @Get(':id')
  @Roles('DOCTOR', 'PATIENT', 'PHARMACIST', 'INSURANCE', 'ADMIN')
  findOne(
    @CurrentUser() user: AuthenticatedUserProfile,
    @Param('id') id: string,
    @Req() req: Request,
  ) {
    return this.medicalRecordsService.findById(id, {
      userId: user.id,
      role: user.role,
      patientId: user.patient?.id,
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
    });
  }

  @Patch(':id')
  @Roles('DOCTOR')
  update(
    @CurrentUser() user: AuthenticatedUserProfile,
    @Param('id') id: string,
    @Body() dto: UpdateMedicalRecordDto,
    @Req() req: Request,
  ) {
    return this.medicalRecordsService.update(id, user.doctor!.id, dto, {
      userId: user.id,
      role: user.role,
      patientId: user.patient?.id,
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
    });
  }

  @Post(':id/attachments')
  @Roles('DOCTOR', 'ADMIN')
  @UseInterceptors(FileInterceptor('file'))
  uploadAttachment(
    @CurrentUser() user: AuthenticatedUserProfile,
    @Param('id') id: string,
    @Req() req: Request,
    @Body('description') description: string | undefined,
    @UploadedFile(
      new ParseFilePipe({
        validators: [
          new MaxFileSizeValidator({ maxSize: 50 * 1024 * 1024 }),
        ],
      }),
    )
    file: Express.Multer.File,
  ) {
    return this.medicalRecordsService.uploadAttachment(id, file, description, {
      userId: user.id,
      role: user.role,
      patientId: user.patient?.id,
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
    });
  }

  @Post(':id/export-ipfs')
  @Roles('DOCTOR', 'ADMIN')
  exportAndUploadToIpfs(
    @CurrentUser() user: AuthenticatedUserProfile,
    @Param('id') id: string,
    @Req() req: Request,
  ) {
    return this.medicalRecordsService.exportAndUploadToIpfs(id, {
      userId: user.id,
      role: user.role,
      patientId: user.patient?.id,
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
    });
  }

  @Get(':id/verify')
  @Roles('DOCTOR', 'PATIENT', 'PHARMACIST', 'INSURANCE', 'ADMIN')
  verify(@Param('id') id: string) {
    return this.medicalRecordsService.verifyIntegrity(id);
  }
}
