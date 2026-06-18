import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { BlockchainService } from '../blockchain/blockchain.service';
import { AccessScope } from '../common/enums';

@Injectable()
export class ConsentsService {
  constructor(
    private prisma: PrismaService,
    private blockchainService: BlockchainService,
  ) {}

  async getSigningParams(patientId: string, doctorUserId: string) {
    const [patient, grantedToUser] = await Promise.all([
      this.prisma.patient.findUnique({
        where: { id: patientId },
        include: { user: { select: { didAddress: true } } },
      }),
      this.prisma.user.findUnique({
        where: { id: doctorUserId },
        select: { didAddress: true },
      }),
    ]);

    if (!patient?.user.didAddress || !grantedToUser?.didAddress) {
      throw new NotFoundException('DID addresses not configured for users');
    }

    const patientAddress = patient.user.didAddress;
    const doctorAddress = grantedToUser.didAddress;
    const nonceBig = await this.blockchainService.getNonce(patientAddress);
    const nonce = Number(nonceBig);

    return {
      patientAddress,
      doctorAddress,
      nonce,
    };
  }

  async grant(
    patientId: string,
    data: {
      grantedToUserId: string;
      accessScope?: AccessScope;
      expiresAt?: Date;
      signature: string;
      nonce: number;
      grantedVia?: string;
    },
  ) {
    const blockchainTxHash = await this.grantOnChain(
      patientId,
      data.grantedToUserId,
      data.accessScope || AccessScope.FULL,
      data.nonce,
      data.signature,
      data.expiresAt,
    );

    if (!blockchainTxHash) {
      throw new BadRequestException(
        'Giao dịch cấp quyền trên Blockchain thất bại. Vui lòng kiểm tra lại chữ ký hoặc kết nối mạng.',
      );
    }

    // Upsert: if consent already exists, reactivate it
    const existing = await this.prisma.accessConsent.findFirst({
      where: {
        patientId,
        grantedToUserId: data.grantedToUserId,
      },
    });

    if (existing) {
      return this.prisma.accessConsent.update({
        where: { id: existing.id },
        data: {
          isActive: true,
          accessScope: data.accessScope || AccessScope.FULL,
          expiresAt: data.expiresAt,
          grantedVia: blockchainTxHash || data.grantedVia,
          grantedAt: new Date(),
        },
      });
    }

    return this.prisma.accessConsent.create({
      data: {
        patientId,
        grantedToUserId: data.grantedToUserId,
        accessScope: data.accessScope || AccessScope.FULL,
        expiresAt: data.expiresAt,
        grantedVia: blockchainTxHash || data.grantedVia,
      },
    });
  }

  async revoke(
    patientId: string,
    grantedToUserId: string,
    nonce: number,
    signature: string,
  ) {
    const consent = await this.prisma.accessConsent.findFirst({
      where: { patientId, grantedToUserId, isActive: true },
    });
    if (!consent) throw new NotFoundException('Active consent not found');

    const success = await this.revokeOnChain(patientId, grantedToUserId, nonce, signature);
    if (!success) {
      throw new BadRequestException(
        'Giao dịch thu hồi quyền trên Blockchain thất bại. Vui lòng kiểm tra lại.',
      );
    }

    return this.prisma.accessConsent.update({
      where: { id: consent.id },
      data: { isActive: false },
    });
  }

  async getByPatient(patientId: string) {
    return this.prisma.accessConsent.findMany({
      where: { patientId },
      include: {
        grantedToUser: {
          select: {
            email: true,
            role: true,
            doctor: { select: { fullName: true, specialty: true } },
          },
        },
      },
      orderBy: { grantedAt: 'desc' },
    });
  }

  async getByUser(userId: string) {
    return this.prisma.accessConsent.findMany({
      where: { grantedToUserId: userId, isActive: true },
      include: {
        patient: {
          select: {
            fullName: true,
            id: true,
            user: { select: { email: true } },
          },
        },
      },
      orderBy: { grantedAt: 'desc' },
    });
  }

  async checkAccess(patientId: string, userId: string): Promise<boolean> {
    const consent = await this.prisma.accessConsent.findFirst({
      where: {
        patientId,
        grantedToUserId: userId,
        isActive: true,
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
    });
    if (!consent) return false;

    const [patient, grantedToUser] = await Promise.all([
      this.prisma.patient.findUnique({
        where: { id: patientId },
        include: { user: { select: { didAddress: true } } },
      }),
      this.prisma.user.findUnique({
        where: { id: userId },
        select: { didAddress: true },
      }),
    ]);

    if (!patient?.user.didAddress || !grantedToUser?.didAddress) {
      return true;
    }

    return this.blockchainService.checkAccess(
      patient.user.didAddress,
      grantedToUser.didAddress,
    );
  }

  private async grantOnChain(
    patientId: string,
    grantedToUserId: string,
    accessScope: AccessScope,
    nonce: number,
    signature: string,
    expiresAt?: Date,
  ): Promise<string> {
    try {
      const addresses = await this.getConsentAddresses(
        patientId,
        grantedToUserId,
      );
      if (!addresses) return '';

      return await this.blockchainService.grantAccess(
        addresses.patientAddress,
        addresses.grantedToAddress,
        this.scopeToContractValue(accessScope),
        expiresAt ? Math.floor(expiresAt.getTime() / 1000) : 0,
        nonce,
        signature,
      );
    } catch (error) {
      console.error('Blockchain consent grant failed:', error);
      return '';
    }
  }

  private async revokeOnChain(
    patientId: string,
    grantedToUserId: string,
    nonce: number,
    signature: string,
  ): Promise<boolean> {
    try {
      const addresses = await this.getConsentAddresses(
        patientId,
        grantedToUserId,
      );
      if (!addresses) return false;

      await this.blockchainService.revokeAccess(
        addresses.patientAddress,
        addresses.grantedToAddress,
        nonce,
        signature,
      );
      return true;
    } catch (error) {
      console.error('Blockchain consent revoke failed:', error);
      return false;
    }
  }

  private async getConsentAddresses(
    patientId: string,
    grantedToUserId: string,
  ): Promise<{ patientAddress: string; grantedToAddress: string } | null> {
    const [patient, grantedToUser] = await Promise.all([
      this.prisma.patient.findUnique({
        where: { id: patientId },
        include: { user: { select: { didAddress: true } } },
      }),
      this.prisma.user.findUnique({
        where: { id: grantedToUserId },
        select: { didAddress: true },
      }),
    ]);

    const patientAddress = patient?.user.didAddress;
    const grantedToAddress = grantedToUser?.didAddress;

    if (!patientAddress || !grantedToAddress) return null;

    return { patientAddress, grantedToAddress };
  }

  private scopeToContractValue(accessScope: AccessScope): number {
    const scopeMap: Record<AccessScope, number> = {
      [AccessScope.FULL]: 0,
      [AccessScope.PRESCRIPTIONS]: 1,
      [AccessScope.LAB_RESULTS]: 2,
      [AccessScope.VISITS]: 3,
    };

    return scopeMap[accessScope] ?? 0;
  }
}
