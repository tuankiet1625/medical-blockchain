import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import FormData from 'form-data';

@Injectable()
export class IpfsService {
  private readonly logger = new Logger(IpfsService.name);
  private readonly apiKey: string;
  private readonly apiSecret: string;
  private readonly gateway: string;

  constructor(private configService: ConfigService) {
    this.apiKey = this.configService.get<string>('PINATA_API_KEY', '');
    this.apiSecret = this.configService.get<string>('PINATA_SECRET', '');
    this.gateway = this.configService.get<string>(
      'PINATA_GATEWAY',
      'https://gateway.pinata.cloud/ipfs',
    );
  }

  async uploadFile(
    buffer: Buffer,
    filename: string,
  ): Promise<{ cid: string; url: string }> {
    if (!this.apiKey || !this.apiSecret) {
      throw new Error('Pinata API credentials not configured');
    }

    const formData = new FormData();
    formData.append('file', buffer, { filename });
    formData.append('pinataMetadata', JSON.stringify({ name: filename }));

    try {
      const response = await axios.post<{ IpfsHash: string }>(
        'https://api.pinata.cloud/pinning/pinFileToIPFS',
        formData,
        {
          headers: {
            ...formData.getHeaders(),
            pinata_api_key: this.apiKey,
            pinata_secret_api_key: this.apiSecret,
          },
          maxBodyLength: Infinity,
          timeout: 60_000,
        },
      );

      const cid = response.data.IpfsHash;
      this.logger.log(`File uploaded to IPFS: CID=${cid}`);

      return {
        cid,
        url: `${this.gateway}/${cid}`,
      };
    } catch (error: unknown) {
      const message = axios.isAxiosError(error)
        ? error.message
        : error instanceof Error
          ? error.message
          : String(error);
      this.logger.error(`IPFS upload failed: ${message}`);
      throw new Error(`IPFS upload failed: ${message}`);
    }
  }

  async uploadJSON(
    data: Record<string, unknown>,
    name: string,
  ): Promise<{ cid: string; url: string }> {
    if (!this.apiKey || !this.apiSecret) {
      throw new Error('Pinata API credentials not configured');
    }

    try {
      const response = await axios.post<{ IpfsHash: string }>(
        'https://api.pinata.cloud/pinning/pinJSONToIPFS',
        {
          pinataContent: data,
          pinataMetadata: { name },
        },
        {
          headers: {
            'Content-Type': 'application/json',
            pinata_api_key: this.apiKey,
            pinata_secret_api_key: this.apiSecret,
          },
          timeout: 30_000,
        },
      );

      const cid = response.data.IpfsHash;
      this.logger.log(`JSON uploaded to IPFS: CID=${cid}`);

      return {
        cid,
        url: `${this.gateway}/${cid}`,
      };
    } catch (error: unknown) {
      const message = axios.isAxiosError(error)
        ? error.message
        : error instanceof Error
          ? error.message
          : String(error);
      this.logger.error(`IPFS JSON upload failed: ${message}`);
      throw new Error(`IPFS JSON upload failed: ${message}`);
    }
  }

  getUrl(cid: string): string {
    return `${this.gateway}/${cid}`;
  }

  async downloadFile(cid: string): Promise<Buffer> {
    try {
      const response = await axios.get<ArrayBuffer>(`${this.gateway}/${cid}`, {
        responseType: 'arraybuffer',
        timeout: 30_000,
      });
      return Buffer.from(response.data);
    } catch (error: unknown) {
      const message = axios.isAxiosError(error)
        ? error.message
        : error instanceof Error
          ? error.message
          : String(error);
      this.logger.error(`IPFS download failed for CID ${cid}: ${message}`);
      throw new Error(`IPFS download failed: ${message}`);
    }
  }
}
