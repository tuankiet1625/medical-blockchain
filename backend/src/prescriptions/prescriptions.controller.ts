import {
  Controller, Get, Post, Patch, Param, Body, UseGuards,
} from '@nestjs/common';
import { PrescriptionsService } from './prescriptions.service';
import type { CreatePrescriptionDto } from './prescriptions.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUserProfile } from '../auth/types/authenticated-user.type';
import type { DispensePrescriptionDto } from './prescriptions.service';

@Controller('prescriptions')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PrescriptionsController {
  constructor(private prescriptionsService: PrescriptionsService) {}

  @Post()
  @Roles('DOCTOR')
  create(
    @CurrentUser() user: AuthenticatedUserProfile,
    @Body() dto: CreatePrescriptionDto,
  ) {
    return this.prescriptionsService.create(user.doctor!.id, dto);
  }

  @Get('patient/:patientId')
  @Roles('DOCTOR', 'PATIENT', 'PHARMACIST', 'ADMIN')
  findByPatient(@Param('patientId') patientId: string) {
    return this.prescriptionsService.findByPatient(patientId);
  }

  @Get('doctor/me')
  @Roles('DOCTOR')
  findMyPrescriptions(@CurrentUser() user: AuthenticatedUserProfile) {
    return this.prescriptionsService.findByDoctor(user.doctor!.id);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.prescriptionsService.findById(id);
  }

  @Patch(':id/dispense')
  @Roles('PHARMACIST')
  dispense(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
    @Body() data: DispensePrescriptionDto,
  ) {
    return this.prescriptionsService.dispense(id, userId, data);
  }

  @Get(':id/verify')
  verify(@Param('id') id: string) {
    return this.prescriptionsService.verifyIntegrity(id);
  }
}
