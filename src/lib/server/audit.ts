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

export type AuditFilters = {
  /** Free text matched against organiser, participant, cell and values. */
  q?: string;
  /** Exact organiser, matched on name or email. */
  actor?: string;
  action?: string;
  status?: "success" | "failed";
  /** Inclusive local dates, YYYY-MM-DD. */
  from?: string;
  to?: string;
  /** Minutes to add to UTC to get the viewer's local time (e.g. 480 for UTC+8). */
  tzOffset?: number;
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** UTC instant for local midnight of `date` plus `days`, as a MySQL timestamp string. */
function localMidnightUtc(date: string, tzOffset: number, days = 0): string {
  const ms =
    Date.parse(`${date}T00:00:00Z`) + days * 86_400_000 - tzOffset * 60_000;
  return new Date(ms).toISOString().slice(0, 23).replace("T", " ");
}

function escapeLike(s: string) {
  return s.replace(/[\\%_]/g, (c) => `\\${c}`);
}

function buildWhere(f: AuditFilters) {
  const clauses: string[] = [];
  const params: (string | number)[] = [];
  const tz = Number.isFinite(f.tzOffset) ? Number(f.tzOffset) : 0;

  const q = f.q?.trim();
  if (q) {
    const like = `%${escapeLike(q)}%`;
    clauses.push(
      `(actor_name LIKE ? OR actor_email LIKE ? OR participant_id LIKE ? OR cell LIKE ?
        OR old_value LIKE ? OR new_value LIKE ? OR error LIKE ?)`,
    );
    params.push(like, like, like, like, like, like, like);
  }
  if (f.actor) {
    clauses.push(
      "(actor_email = ? OR (actor_email IS NULL AND actor_name = ?))",
    );
    params.push(f.actor, f.actor);
  }
  if (f.action) {
    clauses.push("action = ?");
    params.push(f.action);
  }
  if (f.status === "success" || f.status === "failed") {
    clauses.push("status = ?");
    params.push(f.status);
  }
  if (f.from && DATE_RE.test(f.from)) {
    clauses.push("created_at >= ?");
    params.push(localMidnightUtc(f.from, tz));
  }
  if (f.to && DATE_RE.test(f.to)) {
    clauses.push("created_at < ?");
    params.push(localMidnightUtc(f.to, tz, 1));
  }
  return {
    where: clauses.length ? `WHERE ${clauses.join(" AND ")}` : "",
    params,
  };
}

/** Filters as the page shows them: every field a string, "" meaning "any". */
export type FilterValues = {
  q: string;
  actor: string;
  action: string;
  status: "" | "success" | "failed";
  from: string;
  to: string;
};

/** Read filters from a URL's query string (shared by the page and the export). */
export function parseFilters(sp: URLSearchParams): {
  values: FilterValues;
  query: AuditFilters;
} {
  const s = sp.get("status");
  const values: FilterValues = {
    q: sp.get("q") ?? "",
    actor: sp.get("actor") ?? "",
    action: sp.get("action") ?? "",
    status: s === "success" || s === "failed" ? s : "",
    from: sp.get("from") ?? "",
    to: sp.get("to") ?? "",
  };
  const tz = Number(sp.get("tz"));
  return {
    values,
    query: {
      ...values,
      status: values.status || undefined,
      // Real offsets are within ±14 hours; anything else is ignored.
      tzOffset: Number.isFinite(tz) && Math.abs(tz) <= 14 * 60 ? tz : 0,
    },
  };
}

export async function listLogs(
  page: number,
  pageSize: number,
  filters: AuditFilters = {},
) {
  await ensureSchema();
  const pool = getPool();
  const offset = (page - 1) * pageSize;
  const { where, params } = buildWhere(filters);
  const [rows] = await pool.query<(RowDataPacket & AuditRow)[]>(
    `SELECT * FROM audit_logs ${where} ORDER BY id DESC LIMIT ? OFFSET ?`,
    [...params, pageSize, offset],
  );
  const [[count]] = await pool.query<(RowDataPacket & { n: number })[]>(
    `SELECT COUNT(*) AS n FROM audit_logs ${where}`,
    params,
  );
  return {
    rows: rows.map((r) => ({
      ...r,
      created_at: new Date(r.created_at).toISOString(),
    })),
    total: Number(count.n),
  };
}

/** Everyone who has made a change, for the organiser filter. Value is email, else name. */
export async function listActors() {
  await ensureSchema();
  const [rows] = await getPool().query<
    (RowDataPacket & { value: string; label: string })[]
  >(
    `SELECT COALESCE(actor_email, actor_name) AS value,
            MAX(COALESCE(actor_name, actor_email)) AS label
       FROM audit_logs
      WHERE COALESCE(actor_email, actor_name) IS NOT NULL
      GROUP BY value
      ORDER BY label`,
  );
  return rows.map((r) => ({ value: r.value, label: r.label }));
}

/** Most rows one export will return, so a huge log can't exhaust server memory. */
export const EXPORT_LIMIT = 50_000;

/** All matching rows, newest first, for export. */
export async function exportLogs(filters: AuditFilters) {
  await ensureSchema();
  const { where, params } = buildWhere(filters);
  const [rows] = await getPool().query<(RowDataPacket & AuditRow)[]>(
    `SELECT * FROM audit_logs ${where} ORDER BY id DESC LIMIT ?`,
    [...params, EXPORT_LIMIT],
  );
  return rows;
}
