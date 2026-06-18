export type UserRole = 'PATIENT' | 'DOCTOR' | 'PHARMACIST' | 'ADMIN' | 'INSURANCE';

export interface User {
  id: string;
  email: string;
  role: UserRole;
  didAddress: string | null;
  publicKey: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}
