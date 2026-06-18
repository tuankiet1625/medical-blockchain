import {
  Controller, Get, Post, Param, Body, UseGuards,
} from '@nestjs/common';
import { VisitsService } from './visits.service';
import type { CreateVisitDto } from './visits.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUserProfile } from '../auth/types/authenticated-user.type';

@Controller('visits')
@UseGuards(JwtAuthGuard, RolesGuard)
export class VisitsController {
  constructor(private visitsService: VisitsService) {}

  @Post()
  @Roles('DOCTOR')
  create(
    @CurrentUser() user: AuthenticatedUserProfile,
    @Body() dto: CreateVisitDto,
  ) {
    return this.visitsService.create(user.doctor!.id, dto);
  }

  @Get('patient/:patientId')
  @Roles('DOCTOR', 'PATIENT', 'ADMIN')
  findByPatient(@Param('patientId') patientId: string) {
    return this.visitsService.findByPatient(patientId);
  }

  @Get('doctor/me')
  @Roles('DOCTOR')
  findMyVisits(@CurrentUser() user: AuthenticatedUserProfile) {
    return this.visitsService.findByDoctor(user.doctor!.id);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.visitsService.findById(id);
  }

  @Get(':id/verify')
  verify(@Param('id') id: string) {
    return this.visitsService.verifyIntegrity(id);
  }
}
