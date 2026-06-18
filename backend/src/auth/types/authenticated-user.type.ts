export interface AuthenticatedUserProfile {
  id: string;
  didAddress: string | null;
  role: string;
  displayName: string | null;
  patient?: { id: string } | null;
  doctor?: { id: string } | null;
}
