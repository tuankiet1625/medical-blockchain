import type { Patient } from './patient';
import type { Doctor } from './doctor';
import type { Visit } from './medicalRecord';

export type PrescriptionStatus = 'ACTIVE' | 'DISPENSED' | 'EXPIRED' | 'CANCELLED';

export interface PrescriptionItem {
  id: string;
  prescriptionId: string;
  drugName: string;
  drugCode: string | null;
  dosage: string | null;
  frequency: string | null;
  durationDays: number | null;
  quantity: number | null;
  instructions: string | null;
  isDispensed: boolean;
}

export interface Prescription {
  id: string;
  visitId: string;
  doctorId: string;
  patientId: string;
  prescribedDate: string;
  status: PrescriptionStatus;
  digitalSignature: string | null;
  blockchainTxHash: string | null;
  createdAt: string;
  updatedAt: string;
  patient?: Pick<Patient, 'id' | 'fullName'>;
  doctor?: Pick<Doctor, 'id' | 'fullName' | 'specialty'>;
  visit?: Pick<Visit, 'id' | 'visitDate'>;
  items?: PrescriptionItem[];
}
