import { IsEthereumAddress, IsString, IsNotEmpty, IsEnum, IsOptional, IsEmail } from 'class-validator';

export enum WalletRegisterRole {
  PATIENT = 'PATIENT',
  DOCTOR = 'DOCTOR',
  PHARMACIST = 'PHARMACIST',
}

export class WalletRegisterDto {
  @IsEthereumAddress()
  address: string;

  @IsString()
  @IsNotEmpty()
  signature: string;

  @IsEnum(WalletRegisterRole)
  role: WalletRegisterRole;

  @IsString()
  @IsNotEmpty()
  displayName: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  // Doctor-specific
  @IsOptional()
  @IsString()
  licenseNumber?: string;

  @IsOptional()
  @IsString()
  specialty?: string;

  // Patient-specific
  @IsOptional()
  @IsString()
  nationalId?: string;

  @IsOptional()
  @IsString()
  phone?: string;
}
