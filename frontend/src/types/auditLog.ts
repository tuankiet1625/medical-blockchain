export type AuditAction = 'VIEW' | 'CREATE' | 'UPDATE' | 'DELETE' | 'SHARE';

export interface AuditLog {
  id: string;
  userId: string | null;
  action: AuditAction;
  targetTable: string | null;
  targetId: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  blockchainTxHash: string | null;
  timestamp: string;
  user?: {
    id: string;
    email: string;
    displayName?: string;
  } | null;
  details?: any;
}
