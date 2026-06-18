import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AccessScope } from '../common/enums';
import { ConsentsService } from './consents.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUserProfile } from '../auth/types/authenticated-user.type';

interface GrantConsentBody {
  grantedToUserId: string;
  accessScope?: AccessScope;
  expiresAt?: string;
  signature: string;
  nonce: number;
}

interface RevokeConsentBody {
  grantedToUserId: string;
  signature: string;
  nonce: number;
}

@Controller('consents')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ConsentsController {
  constructor(private consentsService: ConsentsService) {}

  @Get('params/:grantedToUserId')
  @Roles('PATIENT')
  getSigningParams(
    @CurrentUser() user: AuthenticatedUserProfile,
    @Param('grantedToUserId') doctorUserId: string,
  ) {
    return this.consentsService.getSigningParams(user.patient!.id, doctorUserId);
  }

  @Post('grant')
  @Roles('PATIENT')
  grant(
    @CurrentUser() user: AuthenticatedUserProfile,
    @Body() data: GrantConsentBody,
  ) {
    return this.consentsService.grant(user.patient!.id, {
      grantedToUserId: data.grantedToUserId,
      accessScope: data.accessScope,
      expiresAt: data.expiresAt ? new Date(data.expiresAt) : undefined,
      signature: data.signature,
      nonce: data.nonce,
    });
  }

  @Post('revoke')
  @Roles('PATIENT')
  revoke(
    @CurrentUser() user: AuthenticatedUserProfile,
    @Body() data: RevokeConsentBody,
  ) {
    return this.consentsService.revoke(
      user.patient!.id,
      data.grantedToUserId,
      data.nonce,
      data.signature,
    );
  }

  @Get('my-consents')
  @Roles('PATIENT')
  getMyConsents(@CurrentUser() user: AuthenticatedUserProfile) {
    return this.consentsService.getByPatient(user.patient!.id);
  }

  @Get('granted-to-me')
  @Roles('DOCTOR', 'PHARMACIST')
  getGrantedToMe(@CurrentUser('id') userId: string) {
    return this.consentsService.getByUser(userId);
  }

  @Get('check/:patientId/:userId')
  checkAccess(
    @Param('patientId') patientId: string,
    @Param('userId') userId: string,
  ) {
    return this.consentsService.checkAccess(patientId, userId);
  }
}
