import type { Schemas } from "../../shared/api/types";
export type Staff = Schemas["Staff"];
export type Customer = Schemas["Customer"];
type Diff = Record<string, unknown>;
export type AuditEntry = Schemas["AuditEntry"] & {
  changes: { before: Diff; after: Diff };
};
export type DirectoryRow = Staff | Customer | AuditEntry;
