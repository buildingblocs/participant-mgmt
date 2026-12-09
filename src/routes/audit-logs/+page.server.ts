import type { PageServerLoad } from "./$types";
import { requireOrgMember } from "$lib/server/auth";
import { listLogs } from "$lib/server/audit";

const PAGE_SIZE = 50;

export const load: PageServerLoad = async (event) => {
  await requireOrgMember(event);
  const page = Math.max(1, Number(event.url.searchParams.get("page")) || 1);

  let logs: Awaited<ReturnType<typeof listLogs>> = { rows: [], total: 0 };
  let error: string | null = null;
  try {
    logs = await listLogs(page, PAGE_SIZE);
  } catch (e) {
    console.error(e);
    error = "Could not load the audit log. Is the database configured?";
  }

  return {
    rows: logs.rows,
    page,
    pages: Math.max(1, Math.ceil(logs.total / PAGE_SIZE)),
    total: logs.total,
    error,
    header: {
      heading: "Audit Logs",
      back: true,
    },
  };
};
