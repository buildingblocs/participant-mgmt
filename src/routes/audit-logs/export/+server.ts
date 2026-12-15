import type { RequestHandler } from "./$types";
import { error } from "@sveltejs/kit";
import { requireOrgMember } from "$lib/server/auth";
import { exportLogs, parseFilters } from "$lib/server/audit";
import { toCsv } from "$lib/server/csv";
import { EVENT_TZ_OFFSET_MIN } from "$lib/time";

const ACTIONS: Record<string, string> = {
  mark_present: "Marked present",
  comment: "Comment",
};

/** "+08:00" style label for a minutes-east-of-UTC offset. */
function offsetLabel(min: number) {
  const sign = min < 0 ? "-" : "+";
  const a = Math.abs(min);
  return `${sign}${String(Math.floor(a / 60)).padStart(2, "0")}:${String(a % 60).padStart(2, "0")}`;
}

export const GET: RequestHandler = async (event) => {
  await requireOrgMember(event);
  const { query } = parseFilters(event.url.searchParams);
  // Always Singapore time: the event is in Singapore, whoever downloads the file.
  const tz = EVENT_TZ_OFFSET_MIN;

  let rows;
  try {
    rows = await exportLogs(query);
  } catch (e) {
    console.error(e);
    error(503, "Could not load the audit log. Is the database configured?");
  }

  // Times in Singapore, in a format spreadsheets recognise as a date.
  const local = (d: Date | string) =>
    new Date(new Date(d).getTime() + tz * 60_000)
      .toISOString()
      .slice(0, 19)
      .replace("T", " ");

  const csv = toCsv([
    [
      `Time (Singapore, UTC${offsetLabel(tz)})`,
      "Organiser",
      "Organiser email",
      "Action",
      "Result",
      "Participant",
      "Cell",
      "Old value",
      "New value",
      "Error",
    ],
    ...rows.map((r) => [
      local(r.created_at),
      r.actor_name,
      r.actor_email,
      ACTIONS[r.action] ?? r.action,
      r.status === "failed" ? "Failed" : "Succeeded",
      r.participant_id,
      r.cell,
      r.old_value,
      r.new_value,
      r.error,
    ]),
  ]);

  const stamp = local(new Date())
    .slice(0, 16)
    .replace(" ", "_")
    .replace(":", "");
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="audit-log_${stamp}.csv"`,
      "Cache-Control": "no-store",
    },
  });
};
