import type { RowDataPacket } from "mysql2";
import { captureException } from "@sentry/sveltekit";
import { ensureSchema, getPool } from "./db";

export type AuditEntry = {
  actorName?: string | null;
  actorEmail?: string | null;
  action: "mark_present" | "comment";
  participantId?: string | null;
  cell: string;
  oldValue?: string | null;
  newValue?: string | null;
  status: "success" | "failed";
  error?: string | null;
};

export type AuditRow = {
  id: number;
  created_at: string;
  actor_name: string | null;
  actor_email: string | null;
  action: string;
  participant_id: string | null;
  cell: string;
  old_value: string | null;
  new_value: string | null;
  status: "success" | "failed";
  error: string | null;
};

/**
 * Record a change. Never throws: a logging outage must not block check-ins,
 * so failures go to the server log and Sentry instead.
 */
export async function logChange(entry: AuditEntry): Promise<void> {
  try {
    await ensureSchema();
    await getPool().execute(
      `INSERT INTO audit_logs
        (actor_name, actor_email, action, participant_id, cell, old_value, new_value, status, error)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        entry.actorName ?? null,
        entry.actorEmail ?? null,
        entry.action,
        entry.participantId ?? null,
        entry.cell,
        entry.oldValue ?? null,
        entry.newValue ?? null,
        entry.status,
        entry.error ?? null,
      ],
    );
  } catch (e) {
    console.error("Failed to write audit log", entry, e);
    captureException(e);
  }
}

export async function listLogs(page: number, pageSize: number) {
  await ensureSchema();
  const pool = getPool();
  const offset = (page - 1) * pageSize;
  const [rows] = await pool.query<(RowDataPacket & AuditRow)[]>(
    "SELECT * FROM audit_logs ORDER BY id DESC LIMIT ? OFFSET ?",
    [pageSize, offset],
  );
  const [[count]] = await pool.query<(RowDataPacket & { n: number })[]>(
    "SELECT COUNT(*) AS n FROM audit_logs",
  );
  return {
    rows: rows.map((r) => ({
      ...r,
      created_at: new Date(r.created_at).toISOString(),
    })),
    total: Number(count.n),
  };
}
