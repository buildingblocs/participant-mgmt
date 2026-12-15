import type { PageServerLoad } from "./$types";
import { requireOrgMember } from "$lib/server/auth";
import { listActors, listLogs, parseFilters } from "$lib/server/audit";

const PAGE_SIZE = 50;

export const load: PageServerLoad = async (event) => {
  await requireOrgMember(event);
  const sp = event.url.searchParams;
  const page = Math.max(1, Number(sp.get("page")) || 1);
  const { values: filters, query } = parseFilters(sp);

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
