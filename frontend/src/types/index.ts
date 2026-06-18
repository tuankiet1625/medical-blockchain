export type { User, UserRole } from './user';
export type { Patient, Allergy, ChronicDisease, Surgery, Gender, Severity, DiseaseStatus } from './patient';
export type { Doctor } from './doctor';
export type { MedicalRecord, Visit, VitalSign, Attachment, VerifyResult, VisitType } from './medicalRecord';
export type { Prescription, PrescriptionItem, PrescriptionStatus } from './prescription';
export type { Consent, AccessScope } from './consent';
export type { AuditLog, AuditAction } from './auditLog';
export type { WalletState } from './wallet';
export type { UploadFormData, UploadStatus } from './recordUpload';
export type { Facility } from './facility';

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
}
