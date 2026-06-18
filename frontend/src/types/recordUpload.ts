export type UploadStatus = 'idle' | 'uploading-ipfs' | 'uploading-chain' | 'success' | 'error';

export interface UploadFormData {
  patientAddress: string;
  recordType: string;
  description: string;
  file: File | null;
}
