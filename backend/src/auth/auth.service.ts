import {
  Injectable,
  NotFoundException,
  UnauthorizedException,
  ConflictException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ethers } from 'ethers';
import { randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { WalletLoginDto } from './dto/login.dto';
import { WalletRegisterDto } from './dto/register.dto';
import { UserRole } from '@prisma/client';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
  ) {}

  // ─── Bước 1: Tạo nonce cho địa chỉ ví ───────────────────────────────────
  async getNonce(address: string): Promise<{ nonce: string; isNew: boolean }> {
    const normalizedAddress = address.toLowerCase();
    const nonce = `Sign this message to login to MedicalChain:\n\nNonce: ${randomBytes(16).toString('hex')}\nTimestamp: ${Date.now()}`;

    let user = await this.prisma.user.findUnique({
      where: { didAddress: normalizedAddress },
    });

    if (!user) {
      // Địa chỉ chưa đăng ký — lưu nonce tạm thời để register
      // Trả về isNew = true để frontend biết cần đăng ký
      return { nonce, isNew: true };
    }

    // Cập nhật nonce mới vào DB
    await this.prisma.user.update({
      where: { didAddress: normalizedAddress },
      data: { nonce },
    });

    return { nonce, isNew: false };
  }

  // ─── Bước 2a: Đăng nhập bằng ví ─────────────────────────────────────────
  async walletLogin(dto: WalletLoginDto) {
    const normalizedAddress = dto.address.toLowerCase();

    const user = await this.prisma.user.findUnique({
      where: { didAddress: normalizedAddress },
      include: { patient: true, doctor: true },
    });

    if (!user) {
      throw new NotFoundException(
        'Địa chỉ ví chưa được đăng ký. Vui lòng tạo tài khoản.',
      );
    }

    if (!user.isActive) {
      throw new UnauthorizedException('Tài khoản đã bị vô hiệu hóa.');
    }

    // Xác minh chữ ký
    this.verifySignature(user.nonce, dto.signature, normalizedAddress);

    // Xoá nonce sau khi dùng (one-time use)
    await this.prisma.user.update({
      where: { didAddress: normalizedAddress },
      data: { nonce: '' },
    });

    const token = this.generateToken(user.id, normalizedAddress, user.role);

    return {
      access_token: token,
      user: {
        id: user.id,
        didAddress: user.didAddress,
        role: user.role,
        displayName:
          user.displayName ||
          user.patient?.fullName ||
          user.doctor?.fullName ||
          normalizedAddress,
      },
    };
  }

  // ─── Bước 2b: Đăng ký tài khoản mới bằng ví ─────────────────────────────
  async walletRegister(dto: WalletRegisterDto, nonce: string) {
    const normalizedAddress = dto.address.toLowerCase();

    // Kiểm tra địa chỉ chưa tồn tại
    const existing = await this.prisma.user.findUnique({
      where: { didAddress: normalizedAddress },
    });

    if (existing) {
      throw new ConflictException(
        'Địa chỉ ví này đã được đăng ký. Vui lòng đăng nhập.',
      );
    }

    // Xác minh chữ ký với nonce nhận được ở bước getNonce
    this.verifySignature(nonce, dto.signature, normalizedAddress);

    const role = dto.role as unknown as UserRole;

    const user = await this.prisma.$transaction(async (tx) => {
      const newUser = await tx.user.create({
        data: {
          didAddress: normalizedAddress,
          role,
          displayName: dto.displayName,
          email: dto.email,
          nonce: '', // Xoá nonce sau khi dùng
        },
      });

      if (role === UserRole.PATIENT) {
        await tx.patient.create({
          data: {
            userId: newUser.id,
            fullName: dto.displayName,
            nationalId: dto.nationalId,
            phone: dto.phone,
          },
        });
      } else if (role === UserRole.DOCTOR) {
        await tx.doctor.create({
          data: {
            userId: newUser.id,
            fullName: dto.displayName,
            licenseNumber: dto.licenseNumber,
            specialty: dto.specialty,
          },
        });
      }

      return newUser;
    });

    const token = this.generateToken(user.id, normalizedAddress, user.role);

    return {
      access_token: token,
      user: {
        id: user.id,
        didAddress: user.didAddress,
        role: user.role,
        displayName: user.displayName,
      },
    };
  }

  // ─── Lấy profile người dùng ──────────────────────────────────────────────
  async getProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        patient: true,
        doctor: { include: { facility: true } },
      },
    });

    if (!user) throw new UnauthorizedException('User not found');

    const { nonce, ...result } = user;
    return result;
  }

  // ─── Private helpers ─────────────────────────────────────────────────────
  private verifySignature(
    nonce: string,
    signature: string,
    expectedAddress: string,
  ) {
    if (!nonce) {
      throw new UnauthorizedException(
        'Nonce không hợp lệ hoặc đã hết hạn. Vui lòng thử lại.',
      );
    }

    try {
      const recovered = ethers.verifyMessage(nonce, signature).toLowerCase();
      if (recovered !== expectedAddress) {
        throw new UnauthorizedException(
          'Chữ ký không hợp lệ. Địa chỉ ví không khớp.',
        );
      }
    } catch (err) {
      if (err instanceof UnauthorizedException) throw err;
      throw new UnauthorizedException('Không thể xác minh chữ ký.');
    }
  }

  private generateToken(
    userId: string,
    address: string,
    role: string,
  ): string {
    return this.jwtService.sign({
      sub: userId,
      address,
      role,
    });
  }
}
