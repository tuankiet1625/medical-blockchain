import {
  Controller,
  Post,
  Get,
  Param,
  Body,
  UseGuards,
  Session,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { WalletLoginDto } from './dto/login.dto';
import { WalletRegisterDto } from './dto/register.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { CurrentUser } from './decorators/current-user.decorator';

// Lưu nonce tạm trên memory (đủ dùng cho dev; dùng Redis cho production)
const nonceStore = new Map<string, { nonce: string; expiresAt: number }>();

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  /**
   * Bước 1: Client gửi địa chỉ ví, nhận về nonce để ký
   */
  @Get('nonce/:address')
  async getNonce(@Param('address') address: string) {
    const normalizedAddress = address.toLowerCase();
    const result = await this.authService.getNonce(normalizedAddress);

    // Lưu nonce vào memory store với TTL 5 phút (cho register flow)
    nonceStore.set(normalizedAddress, {
      nonce: result.nonce,
      expiresAt: Date.now() + 5 * 60 * 1000,
    });

    return result;
  }

  /**
   * Bước 2a: Đăng nhập — gửi địa chỉ + chữ ký
   */
  @Post('wallet-login')
  walletLogin(@Body() dto: WalletLoginDto) {
    return this.authService.walletLogin(dto);
  }

  /**
   * Bước 2b: Đăng ký tài khoản mới — gửi địa chỉ + chữ ký + thông tin vai trò
   */
  @Post('wallet-register')
  walletRegister(@Body() dto: WalletRegisterDto) {
    const normalizedAddress = dto.address.toLowerCase();

    // Lấy nonce đã lưu từ bước 1
    const stored = nonceStore.get(normalizedAddress);
    if (!stored || Date.now() > stored.expiresAt) {
      nonceStore.delete(normalizedAddress);
      return { message: 'Nonce hết hạn. Vui lòng bắt đầu lại.' };
    }

    const nonce = stored.nonce;
    nonceStore.delete(normalizedAddress); // One-time use

    return this.authService.walletRegister(dto, nonce);
  }

  /**
   * Lấy profile người dùng hiện tại
   */
  @UseGuards(JwtAuthGuard)
  @Get('profile')
  getProfile(@CurrentUser('id') userId: string) {
    return this.authService.getProfile(userId);
  }
}
