import {
  Controller,
  Get,
  Patch,
  Param,
  Body,
  Query,
  UseGuards,
} from '@nestjs/common';
import { PatientsService } from './patients.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUserProfile } from '../auth/types/authenticated-user.type';
import type { UpdatePatientDto } from './patients.service';

@Controller('patients')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PatientsController {
  constructor(private patientsService: PatientsService) {}

  @Get()
  @Roles('DOCTOR', 'ADMIN')
  findAll(@Query('page') page?: string, @Query('limit') limit?: string) {
    return this.patientsService.findAll(
      page ? parseInt(page) : 1,
      limit ? parseInt(limit) : 20,
    );
  }

  @Get('me')
  @Roles('PATIENT')
  getMyProfile(@CurrentUser('id') userId: string) {
    return this.patientsService.findByUserId(userId);
  }

  @Get(':id')
  @Roles('DOCTOR', 'ADMIN', 'PATIENT')
  findOne(@CurrentUser() user: AuthenticatedUserProfile, @Param('id') id: string) {
    return this.patientsService.findById(id, {
      userId: user.id,
      role: user.role,
      patientId: user.patient?.id,
    });
  }

  @Patch(':id')
  @Roles('PATIENT', 'ADMIN')
  update(@Param('id') id: string, @Body() data: UpdatePatientDto) {
    return this.patientsService.update(id, data);
  }
}
