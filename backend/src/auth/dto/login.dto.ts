import { IsEthereumAddress, IsString, IsNotEmpty } from 'class-validator';

export class WalletLoginDto {
  @IsEthereumAddress()
  address: string;

  @IsString()
  @IsNotEmpty()
  signature: string;
}
