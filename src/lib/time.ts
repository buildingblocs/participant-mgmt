/** The conference runs in Singapore, so the app shows and counts time there. */
export const EVENT_TIME_ZONE = "Asia/Singapore";

/** Singapore is UTC+8 all year (no daylight saving), in minutes east of UTC. */
export const EVENT_TZ_OFFSET_MIN = 480;

/** Date of Day 1 in Singapore, YYYY-MM-DD. Day 2 is the next date, and so on. */
export const FIRST_DAY = "2026-12-14";

/** Number of days the attendance sheet has columns for. */
export const DAY_COUNT = 5;

/** Today's date in Singapore as YYYY-MM-DD, whatever zone the device is in. */
export function singaporeDate(now = new Date()): string {
  // en-CA formats dates as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: EVENT_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/**
 * Conference day for today in Singapore ("1" to "5"), counted from FIRST_DAY.
 * Before and After conference it gives "1"; during conference it gives day number.
 */
export function todaysDay(now = new Date()): string {
  const diff = Math.round(
    (Date.parse(`${singaporeDate(now)}T00:00:00Z`) -
      Date.parse(`${FIRST_DAY}T00:00:00Z`)) /
      86_400_000,
  );
  return String(diff > 5 ? 1 : Math.min(Math.max(diff + 1, 1), DAY_COUNT));
}

/** A date and time shown in Singapore time, e.g. "16/12/2026, 9:41:05 am". */
export function formatSingaporeTime(iso: string | Date): string {
  return new Date(iso).toLocaleString("en-SG", { timeZone: EVENT_TIME_ZONE });
}
