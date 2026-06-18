import type { Patient } from './patient';
import type { Doctor } from './doctor';

export type VisitType = 'OUTPATIENT' | 'INPATIENT' | 'EMERGENCY';

export interface VitalSign {
  id: string;
  visitId: string;
  recordedAt: string;
  temperature: number | null;
  bloodPressureSystolic: number | null;
  bloodPressureDiastolic: number | null;
  heartRate: number | null;
  respiratoryRate: number | null;
  oxygenSaturation: number | null;
  weight: number | null;
  height: number | null;
}

export interface Visit {
  id: string;
  recordId: string;
  doctorId: string;
  facilityId: string | null;
  visitDate: string;
  visitType: VisitType;
  chiefComplaint: string | null;
  diagnosisCode: string | null;
  diagnosisDescription: string | null;
  treatmentPlan: string | null;
  notes: string | null;
  blockchainTxHash: string | null;
  createdAt: string;
  updatedAt: string;
  doctor?: Pick<Doctor, 'id' | 'fullName' | 'specialty'>;
  vitalSigns?: VitalSign[];
}

export interface Attachment {
  id: string;
  recordId: string;
  fileName: string;
  ipfsCid: string;
  ipfsUrl: string;
  description: string | null;
  createdAt: string;
}

export interface MedicalRecord {
  id: string;
  patientId: string;
  blockchainHash: string | null;
  ipfsCid: string | null;
  createdAt: string;
  updatedAt: string;
  // extended fields returned by the backend (not in prisma schema directly)
  title?: string;
  diagnosisCode?: string;
  diagnosisDescription?: string;
  notes?: string;
  blockchainTxHash?: string;
  patient?: Pick<Patient, 'id' | 'fullName' | 'gender' | 'bloodType'> & {
    user?: { didAddress: string | null };
  };
  createdByDoctor?: Pick<Doctor, 'id' | 'fullName'>;
  visits?: Visit[];
  attachments?: Attachment[];
}

export interface VerifyResult {
  isValid: boolean;
  message: string;
}
