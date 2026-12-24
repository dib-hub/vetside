/** One audit_log row: who did what, and the values before and after. */
export type AuditRow = { actor: string; action: string; entity: string; entity_id: string; before: unknown; after: unknown; created_at: string };

// shortcut: rows are kept in memory with the sample data, call the audit_log database function once supabase/ exists
export function audit(log: AuditRow[], row: Omit<AuditRow, "created_at">) {
  log.push({ ...row, created_at: new Date().toISOString() });
}
