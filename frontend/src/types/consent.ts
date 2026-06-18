import type { Patient } from './patient';
import type { User } from './user';

export type AccessScope = 'FULL' | 'PRESCRIPTIONS' | 'LAB_RESULTS' | 'VISITS';

export interface Consent {
  id: string;
  patientId: string;
  grantedToUserId: string;
  accessScope: AccessScope;
  grantedAt: string;
  expiresAt: string | null;
  isActive: boolean;
  grantedVia: string | null;
  patient?: Pick<Patient, 'id' | 'fullName'>;
  grantedToUser?: Pick<User, 'id' | 'email'> & {
    doctor?: { fullName: string };
  };
}
