export interface Facility {
  id: string;
  name: string;
  type: 'HOSPITAL' | 'CLINIC' | 'LAB' | 'PHARMACY';
  address: string | null;
  licenseNumber: string | null;
  didAddress: string | null;
  contactPhone: string | null;
  isVerified: boolean;
  createdAt: string;
  updatedAt: string;
}
