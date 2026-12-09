import { google } from "googleapis";
import serviceAcc from "$lib/service-acc";
import { env } from "$env/dynamic/private";
import { logChange, type AuditEntry } from "$lib/server/audit";

const creds = serviceAcc();
const SCOPES = ["https://www.googleapis.com/auth/spreadsheets"];
const auth = new google.auth.GoogleAuth({
  scopes: SCOPES,
  credentials: creds,
});
const sheets = google.sheets({ version: "v4", auth });
let SHEET_ENTRY_FREEBIES_RANGE: string;

if (!env.SHEET_ID) {
  throw new Error("SHEET_ID env var undefined");
}
if (!env.SHEET_NAME) {
  throw new Error("SHEET_NAME env var undefined");
}
if (!env.SHEET_INFO) {
  throw new Error("SHEET_INFO env var undefined");
}
if (!env.SHEET_ENTRY_FREEBIES) {
  throw new Error("SHEET_ENTRY_FREEBIES env var undefined");
}

const SHEET_ID = env.SHEET_ID;
const SHEET_NAME = env.SHEET_NAME;
const SHEET_INFO = env.SHEET_INFO;
const SHEET_ENTRY_FREEBIES = env.SHEET_ENTRY_FREEBIES;

function columnToNumber(column: string) {
  return column
    .toUpperCase()
    .split("")
    .reduce((acc, char) => acc * 26 + char.charCodeAt(0) - 64, 0);
}

function isColumnLetter(value: unknown): value is string {
  return typeof value === "string" && /^[A-Z]+$/i.test(value);
}

try {
  const parsedFreebies = JSON.parse(SHEET_ENTRY_FREEBIES);
  const columnLetters = Object.values(parsedFreebies);
  if (columnLetters.length === 0) {
    throw new Error("Freebies environment variable is empty.");
  }
  if (!columnLetters.every(isColumnLetter)) {
    throw new Error(
      "Freebies environment variable must map to column letters.",
    );
  }
  columnLetters.sort((a, b) => columnToNumber(a) - columnToNumber(b));
  const startColumn = columnLetters[0];
  const endColumn = columnLetters[columnLetters.length - 1];
  SHEET_ENTRY_FREEBIES_RANGE = `${startColumn}:${endColumn}`;
} catch (e) {
  console.error("Error parsing or formatting SHEET_ENTRY_FREEBIES JSON:", e);
  throw new Error("SHEET_ENTRY_FREEBIES is not valid or cannot be formatted.");
}

export async function get(type: "physical" | "virtual") {
  if (type == "physical") {
    return await sheets.spreadsheets.values.get({
      spreadsheetId: SHEET_ID,
      range: SHEET_NAME + SHEET_INFO,
    });
  } else {
    return {
      data: null,
    };
  }
}

export async function batchGet() {
  return await sheets.spreadsheets.values.batchGet({
    spreadsheetId: SHEET_ID,
    ranges: [SHEET_NAME + SHEET_INFO, SHEET_NAME + SHEET_ENTRY_FREEBIES_RANGE],
  });
}

export type UpdateContext = {
  actor?: { name?: string | null; email?: string | null };
  action: AuditEntry["action"];
  participantId?: string | null;
};

/**
 * Write a single cell (TRUE when no value is given) and record the change,
 * including the previous value and any failure, in the audit log.
 */
export async function update(
  range: string,
  value: string | undefined,
  ctx: UpdateContext,
) {
  const cell = SHEET_NAME + range;
  const newValue = value ?? "TRUE";
  let oldValue: string | null = null;
  try {
    const prev = await sheets.spreadsheets.values.get({
      spreadsheetId: SHEET_ID,
      range: cell,
    });
    oldValue = prev.data.values?.[0]?.[0] ?? null;
  } catch (e) {
    console.error("Could not read previous cell value", e);
  }

  const base = {
    actorName: ctx.actor?.name,
    actorEmail: ctx.actor?.email,
    action: ctx.action,
    participantId: ctx.participantId,
    cell: range,
    oldValue,
    newValue,
  };

  try {
    const result = await sheets.spreadsheets.values.update({
      spreadsheetId: SHEET_ID,
      range: cell,
      valueInputOption: "USER_ENTERED",
      requestBody: { values: [[newValue]] },
    });
    await logChange({ ...base, status: "success" });
    return result;
  } catch (e) {
    await logChange({ ...base, status: "failed", error: String(e) });
    throw e;
  }
}

// export async function batchUpdate(ranges: string[]) {
// 	const data = ranges.map(r => ({
// 		range: `${SHEET_NAME_VIRTUAL}${r}`,
// 		values: [["TRUE"]]
// 	}));

// 	return await sheets.spreadsheets.values.batchUpdate({
// 		spreadsheetId: SHEET_ID,
// 		resource: {
// 			data,
// 			valueInputOption: "USER_ENTERED"
// 		}
// 	})
// }
