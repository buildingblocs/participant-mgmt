/**
 * Quote one CSV field. Values starting with =, +, -, @, tab or CR are prefixed
 * with ' so spreadsheet apps show them as text instead of running them as
 * formulas (participant comments are free text).
 */
export function csvField(value: unknown): string {
  let s = value == null ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Rows to CSV text with CRLF line ends and a BOM so Excel reads UTF-8. */
export function toCsv(rows: unknown[][]): string {
  return (
    "\uFEFF" + rows.map((r) => r.map(csvField).join(",")).join("\r\n") + "\r\n"
  );
}
