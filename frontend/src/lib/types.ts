export type Role = "admin" | "user";
export type ContractStatus = "Draft" | "Active" | "Executed" | "Expired";

export const STATUSES: ContractStatus[] = ["Draft", "Active", "Executed", "Expired"];

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  isActive: boolean;
  lastLoginAt?: string;
  createdAt: string;
}

export interface UserRef {
  id?: string;
  _id?: string;
  name: string;
  email: string;
}

export interface Party {
  name: string;
  email?: string;
  role?: string;
}

export interface Permissions {
  canView: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canRestore: boolean;
}

export interface Contract {
  id: string;
  title: string;
  description?: string;
  parties: Party[];
  startDate?: string | null;
  endDate?: string | null;
  status: ContractStatus;
  owner: UserRef;
  updatedBy?: UserRef;
  version: number;
  isDeleted: boolean;
  deletedAt?: string;
  createdAt: string;
  updatedAt: string;
  permissions: Permissions;
  allowedTransitions?: ContractStatus[];
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface Snapshot {
  title: string;
  description: string;
  parties: Party[];
  startDate?: string | null;
  endDate?: string | null;
  status: ContractStatus;
}

export interface Version {
  id: string;
  version: number;
  snapshot: Snapshot;
  changedFields: string[];
  changedBy?: UserRef;
  note?: string;
  createdAt: string;
}

export interface Change {
  field: keyof Snapshot;
  type: "value" | "list";
  from: unknown;
  to: unknown;
  added?: Party[];
  removed?: Party[];
}

export type AuditAction = "CREATED" | "UPDATED" | "STATUS_CHANGED" | "DELETED" | "RESTORED" | "AUTO_EXPIRED";

export interface AuditLog {
  id: string;
  action: AuditAction;
  actor?: UserRef | null;
  message: string;
  meta?: { version?: number; from?: string; to?: string; note?: string; fields?: string[] };
  createdAt: string;
}

export interface Stats {
  total: number;
  byStatus: Record<ContractStatus, number>;
  expiringSoon: number;
  recent: Pick<Contract, "id" | "title" | "status" | "updatedAt" | "endDate">[];
}

export interface ContractEvent {
  type: "created" | "updated" | "deleted" | "restored";
  contractId: string;
  title: string;
  status: ContractStatus;
  version: number;
  actor: { id: string; name: string } | null;
  at: string;
}
