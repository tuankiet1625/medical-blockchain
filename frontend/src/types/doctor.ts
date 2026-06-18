export interface Doctor {
  id: string;
  userId: string;
  fullName: string;
  licenseNumber: string | null;
  specialty: string | null;
  facilityId: string | null;
  degree: string | null;
  experienceYears: number | null;
  licenseExpiryDate: string | null;
  blockchainVerified: boolean;
  createdAt: string;
  updatedAt: string;
}
