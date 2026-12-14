import type { PageServerLoad } from "./$types";
import { requireOrgMember } from "$lib/server/auth";
import { listActors, listLogs, type AuditFilters } from "$lib/server/audit";

const PAGE_SIZE = 50;

export const load: PageServerLoad = async (event) => {
  await requireOrgMember(event);
  const sp = event.url.searchParams;
  const page = Math.max(1, Number(sp.get("page")) || 1);

  const s = sp.get("status");
  const status: "success" | "failed" | "" =
    s === "success" || s === "failed" ? s : "";
  const filters = {
    q: sp.get("q") ?? "",
    actor: sp.get("actor") ?? "",
    action: sp.get("action") ?? "",
    status,
    from: sp.get("from") ?? "",
    to: sp.get("to") ?? "",
  };
  const query: AuditFilters = {
    ...filters,
    status: filters.status || undefined,
    tzOffset: Number(sp.get("tz")) || 0,
  };

  let logs: Awaited<ReturnType<typeof listLogs>> = { rows: [], total: 0 };
  let actors: Awaited<ReturnType<typeof listActors>> = [];
  let error: string | null = null;
  try {
    [logs, actors] = await Promise.all([
      listLogs(page, PAGE_SIZE, query),
      listActors(),
    ]);
  } catch (e) {
    console.error(e);
    error = "Could not load the audit log. Is the database configured?";
  }

  return {
    rows: logs.rows,
    page,
    pages: Math.max(1, Math.ceil(logs.total / PAGE_SIZE)),
    total: logs.total,
    filters,
    filtered: Object.values(filters).some(Boolean),
    actors,
    error,
    header: {
      heading: "Audit Logs",
      back: true,
    },
  };
};
