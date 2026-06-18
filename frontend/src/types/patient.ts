import type { User } from './user';

export type Gender = 'MALE' | 'FEMALE' | 'OTHER';
export type Severity = 'MILD' | 'MODERATE' | 'SEVERE';
export type DiseaseStatus = 'ACTIVE' | 'RESOLVED';

export interface Allergy {
  id: string;
  patientId: string;
  allergen: string;
  reactionType: string | null;
  severity: Severity;
  notedByDoctorId: string | null;
  notedDate: string | null;
  createdAt: string;
}

export interface ChronicDisease {
  id: string;
  patientId: string;
  icdCode: string | null;
  diseaseName: string;
  diagnosedDate: string | null;
  status: DiseaseStatus;
  managingDoctorId: string | null;
  createdAt: string;
}

export interface Surgery {
  id: string;
  patientId: string;
  procedureName: string;
  surgeryDate: string | null;
  facilityId: string | null;
  surgeonDoctorId: string | null;
  notes: string | null;
  outcome: string | null;
  createdAt: string;
}

export interface Patient {
  id: string;
  userId: string;
  fullName: string;
  dateOfBirth: string | null;
  gender: Gender | null;
  nationalId: string | null;
  insuranceNumber: string | null;
  bloodType: string | null;
  phone: string | null;
  address: string | null;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  createdAt: string;
  updatedAt: string;
  user?: Pick<User, 'email' | 'role' | 'didAddress'>;
  allergies?: Allergy[];
  chronicDiseases?: ChronicDisease[];
  surgeries?: Surgery[];
  medicalRecords?: any[];
}
