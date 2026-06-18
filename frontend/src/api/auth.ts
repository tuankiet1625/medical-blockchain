import api from './client';

export interface WalletRegisterData {
  address: string;
  signature: string;
  role: 'PATIENT' | 'DOCTOR' | 'PHARMACIST';
  displayName: string;
  email?: string;
  nationalId?: string;
  phone?: string;
  licenseNumber?: string;
  specialty?: string;
}

export interface AuthUser {
  id: string;
  didAddress: string;
  role: string;
  displayName?: string;
}

export interface AuthResponse {
  access_token: string;
  user: AuthUser;
}

export const authApi = {
  /**
   * Bước 1: Lấy nonce từ server để ký
   */
  getNonce: (address: string): Promise<{ nonce: string; isNew: boolean }> =>
    api.get(`/auth/nonce/${address}`).then((r) => r.data),

  /**
   * Bước 2a: Đăng nhập bằng chữ ký
   */
  walletLogin: (data: { address: string; signature: string }): Promise<AuthResponse> =>
    api.post('/auth/wallet-login', data).then((r) => r.data),

  /**
   * Bước 2b: Đăng ký tài khoản mới bằng ví
   */
  walletRegister: (data: WalletRegisterData): Promise<AuthResponse> =>
    api.post('/auth/wallet-register', data).then((r) => r.data),

  /**
   * Lấy thông tin profile
   */
  getProfile: () =>
    api.get('/auth/profile').then((r) => r.data),
};
