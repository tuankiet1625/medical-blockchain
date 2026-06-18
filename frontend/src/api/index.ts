import api from './client';
import type {
  Patient,
  Doctor,
  MedicalRecord,
  Visit,
  Prescription,
  Consent,
  AuditLog,
  Facility,
  VerifyResult,
  PaginatedResponse,
} from '../types';

// ─── Patients ────────────────────────────────────────────────────────────────
export const patientsApi = {
  getAll: (page = 1, limit = 20): Promise<PaginatedResponse<Patient>> =>
    api.get('/patients', { params: { page, limit } }).then((r) => r.data),

  getById: (id: string): Promise<Patient> =>
    api.get(`/patients/${id}`).then((r) => r.data),

  getMyProfile: (): Promise<Patient> =>
    api.get('/patients/me').then((r) => r.data),

  update: (id: string, data: Partial<Omit<Patient, 'id' | 'userId' | 'createdAt' | 'updatedAt' | 'user'>>): Promise<Patient> =>
    api.patch(`/patients/${id}`, data).then((r) => r.data),
};

// ─── Doctors ─────────────────────────────────────────────────────────────────
export const doctorsApi = {
  getAll: (page = 1, limit = 20): Promise<PaginatedResponse<Doctor>> =>
    api.get('/doctors', { params: { page, limit } }).then((r) => r.data),

  getById: (id: string): Promise<Doctor> =>
    api.get(`/doctors/${id}`).then((r) => r.data),

  getMyProfile: (): Promise<Doctor> =>
    api.get('/doctors/me').then((r) => r.data),
};

// ─── Visits ──────────────────────────────────────────────────────────────────
export const visitsApi = {
  create: (data: {
    patientId: string;
    recordId?: string;
    facilityId?: string;
    visitType?: 'OUTPATIENT' | 'INPATIENT' | 'EMERGENCY';
    chiefComplaint?: string;
    diagnosisCode?: string;
    diagnosisDescription?: string;
    treatmentPlan?: string;
    notes?: string;
  }): Promise<Visit> =>
    api.post('/visits', data).then((r) => r.data),

  getByPatient: (patientId: string): Promise<Visit[]> =>
    api.get(`/visits/patient/${patientId}`).then((r) => r.data),

  getMyVisits: (): Promise<Visit[]> =>
    api.get('/visits/doctor/me').then((r) => r.data),

  getById: (id: string): Promise<Visit> =>
    api.get(`/visits/${id}`).then((r) => r.data),

  verifyIntegrity: (id: string): Promise<VerifyResult> =>
    api.get(`/visits/${id}/verify`).then((r) => r.data),
};

// ─── Medical Records ─────────────────────────────────────────────────────────
export const medicalRecordsApi = {
  create: (data: Partial<MedicalRecord> & { initialVisit?: Partial<Visit> }): Promise<MedicalRecord> =>
    api.post('/medical-records', data).then((r) => r.data),

  getAll: (params: Record<string, string> = {}): Promise<PaginatedResponse<MedicalRecord>> =>
    api.get('/medical-records', { params }).then((r) => r.data),

  getById: (id: string): Promise<MedicalRecord> =>
    api.get(`/medical-records/${id}`).then((r) => r.data),

  update: (id: string, data: Partial<MedicalRecord>): Promise<MedicalRecord> =>
    api.patch(`/medical-records/${id}`, data).then((r) => r.data),

  uploadAttachment: (id: string, file: File, description?: string): Promise<MedicalRecord> => {
    const formData = new FormData();
    formData.append('file', file);
    if (description) formData.append('description', description);
    return api.post(`/medical-records/${id}/attachments`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 60_000,
    }).then((r) => r.data);
  },

  verifyIntegrity: (id: string): Promise<VerifyResult> =>
    api.get(`/medical-records/${id}/verify`).then((r) => r.data),
};

// ─── Prescriptions ───────────────────────────────────────────────────────────
export const prescriptionsApi = {
  create: (data: Partial<Prescription>): Promise<Prescription> =>
    api.post('/prescriptions', data).then((r) => r.data),

  getByPatient: (patientId: string): Promise<Prescription[]> =>
    api.get(`/prescriptions/patient/${patientId}`).then((r) => r.data),

  getMyPrescriptions: (): Promise<Prescription[]> =>
    api.get('/prescriptions/doctor/me').then((r) => r.data),

  getById: (id: string): Promise<Prescription> =>
    api.get(`/prescriptions/${id}`).then((r) => r.data),

  dispense: (id: string, data: { pharmacyId?: string; batchNumber?: string }): Promise<Prescription> =>
    api.patch(`/prescriptions/${id}/dispense`, data).then((r) => r.data),

  verifyIntegrity: (id: string): Promise<VerifyResult> =>
    api.get(`/prescriptions/${id}/verify`).then((r) => r.data),
};

// ─── Consents ────────────────────────────────────────────────────────────────
export const consentsApi = {
  getSigningParams: (grantedToUserId: string): Promise<{ patientAddress: string; doctorAddress: string; nonce: number }> =>
    api.get(`/consents/params/${grantedToUserId}`).then((r) => r.data),

  grant: (data: { grantedToUserId: string; accessScope?: string; expiresAt?: string; signature: string; nonce: number }): Promise<Consent> =>
    api.post('/consents/grant', data).then((r) => r.data),

  revoke: (data: { grantedToUserId: string; signature: string; nonce: number }): Promise<Consent> =>
    api.post('/consents/revoke', data).then((r) => r.data),

  getMyConsents: (): Promise<Consent[]> =>
    api.get('/consents/my-consents').then((r) => r.data),

  getGrantedToMe: (): Promise<Consent[]> =>
    api.get('/consents/granted-to-me').then((r) => r.data),
};

// ─── Audit Logs ──────────────────────────────────────────────────────────────
export const auditApi = {
  getAll: (page = 1, limit = 50): Promise<PaginatedResponse<AuditLog>> =>
    api.get('/audit-logs', { params: { page, limit } }).then((r) => r.data),

  getMyActivity: (page = 1, limit = 50): Promise<PaginatedResponse<AuditLog>> =>
    api.get('/audit-logs/my-activity', { params: { page, limit } }).then((r) => r.data),

  getByTarget: (targetTable: string, targetId: string): Promise<AuditLog[]> =>
    api.get(`/audit-logs/target/${targetTable}/${targetId}`).then((r) => r.data),
};

// ─── IPFS ────────────────────────────────────────────────────────────────────
export const ipfsApi = {
  upload: (file: File): Promise<{ cid: string; url: string }> => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post('/ipfs/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 60_000,
    }).then((r) => r.data);
  },
};

// ─── Facilities ───────────────────────────────────────────────────────────────
export const facilitiesApi = {
  getAll: (page = 1, limit = 20): Promise<PaginatedResponse<Facility>> =>
    api.get('/facilities', { params: { page, limit } }).then((r) => r.data),

  getById: (id: string): Promise<Facility> =>
    api.get(`/facilities/${id}`).then((r) => r.data),

  create: (data: Partial<Facility>): Promise<Facility> =>
    api.post('/facilities', data).then((r) => r.data),
};
