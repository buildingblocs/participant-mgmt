import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import type { Cookies } from "@sveltejs/kit";
import type { RowDataPacket, ResultSetHeader } from "mysql2";
import { env } from "$env/dynamic/private";
import { ensureSchema, getPool } from "./db";

/** Cookie holding a signed reference to the passcode an organiser logged in with. */
export const PASSCODE_COOKIE = "pc_session";
const SESSION_MAX_AGE_S = 60 * 60 * 24 * 7; // 7 days

export type PasscodeRow = {
  id: number;
  name: string;
  created_at: string;
  created_by: string | null;
  last_used_at: string | null;
};

function secret(): string {
  const s = env.AUTH_SECRET;
  if (!s) throw new Error("AUTH_SECRET env var undefined");
  return s;
}

/**
 * Codes are stored as a keyed hash, so a leaked database alone does not
 * reveal them. The plain code is shown once, when it is created.
 */
function hashCode(code: string): string {
  return createHmac("sha256", secret())
    .update(`passcode:${code}`)
    .digest("hex");
}

function sign(payload: string): string {
  return createHmac("sha256", secret())
    .update(`pc_session:${payload}`)
    .digest("base64url");
}

export function isValidCodeFormat(code: unknown): code is string {
  return typeof code === "string" && /^\d{6}$/.test(code);
}

export async function listPasscodes(): Promise<PasscodeRow[]> {
  await ensureSchema();
  const [rows] = await getPool().query<(RowDataPacket & PasscodeRow)[]>(
    "SELECT id, name, created_at, created_by, last_used_at FROM passcodes ORDER BY id DESC",
  );
  return rows.map((r) => ({
    ...r,
    created_at: new Date(r.created_at).toISOString(),
    last_used_at: r.last_used_at
      ? new Date(r.last_used_at).toISOString()
      : null,
  }));
}

/** Creates a passcode with a fresh random 6-digit code and returns the plain code. */
export async function createPasscode(name: string, createdBy: string | null) {
  await ensureSchema();
  for (let attempt = 0; attempt < 20; attempt++) {
    const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
    try {
      const [res] = await getPool().execute<ResultSetHeader>(
        "INSERT INTO passcodes (name, code_hash, created_by) VALUES (?, ?, ?)",
        [name, hashCode(code), createdBy],
      );
      return { id: res.insertId, code };
    } catch (e) {
      if ((e as { code?: string }).code === "ER_DUP_ENTRY") continue;
      throw e;
    }
  }
  throw new Error("Could not generate a unique code");
}

export async function deletePasscode(id: number): Promise<void> {
  await ensureSchema();
  await getPool().execute("DELETE FROM passcodes WHERE id = ?", [id]);
}

/** Returns the passcode matching a plain code, or null. */
export async function findByCode(
  code: string,
): Promise<{ id: number; name: string } | null> {
  await ensureSchema();
  const [rows] = await getPool().execute<
    (RowDataPacket & { id: number; name: string })[]
  >("SELECT id, name FROM passcodes WHERE code_hash = ?", [hashCode(code)]);
  const row = rows[0];
  if (!row) return null;
  await getPool().execute(
    "UPDATE passcodes SET last_used_at = CURRENT_TIMESTAMP(3) WHERE id = ?",
    [row.id],
  );
  return { id: row.id, name: row.name };
}

async function findById(
  id: number,
): Promise<{ id: number; name: string } | null> {
  await ensureSchema();
  const [rows] = await getPool().execute<
    (RowDataPacket & { id: number; name: string })[]
  >("SELECT id, name FROM passcodes WHERE id = ?", [id]);
  return rows[0] ? { id: rows[0].id, name: rows[0].name } : null;
}

export function setPasscodeCookie(
  cookies: Cookies,
  id: number,
  secure: boolean,
) {
  const expires = Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_S;
  const payload = `${id}.${expires}`;
  cookies.set(PASSCODE_COOKIE, `${payload}.${sign(payload)}`, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure,
    maxAge: SESSION_MAX_AGE_S,
  });
}

export function clearPasscodeCookie(cookies: Cookies) {
  cookies.delete(PASSCODE_COOKIE, { path: "/" });
}

/**
 * Reads the passcode cookie. The passcode is looked up again on every
 * request, so deleting it on the Passcodes page logs that organiser out.
 */
export async function readPasscodeSession(cookies: Cookies) {
  const raw = cookies.get(PASSCODE_COOKIE);
  if (!raw) return null;
  const [id, expires, sig] = raw.split(".");
  if (!id || !expires || !sig) return null;

  const expected = Buffer.from(sign(`${id}.${expires}`));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given))
    return null;
  if (Number(expires) * 1000 < Date.now()) return null;

  try {
    const pc = await findById(Number(id));
    if (!pc) return null;
    return { ...pc, expires: new Date(Number(expires) * 1000).toISOString() };
  } catch (e) {
    console.error("Failed to verify passcode session", e);
    return null;
  }
}

/*
 * Brute-force protection: 6 digits is only a million codes, so failed
 * attempts are limited per IP and across all clients. In memory, which is
 * enough for the single Node process this app runs as.
 */
const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILS_PER_IP = 5;
const MAX_FAILS_GLOBAL = 50;
const failsByIp = new Map<string, number[]>();
let globalFails: number[] = [];

function recent(times: number[] | undefined, now: number) {
  return (times ?? []).filter((t) => now - t < WINDOW_MS);
}

export function isRateLimited(ip: string): boolean {
  const now = Date.now();
  globalFails = recent(globalFails, now);
  const ipFails = recent(failsByIp.get(ip), now);
  if (ipFails.length) failsByIp.set(ip, ipFails);
  else failsByIp.delete(ip);
  return (
    ipFails.length >= MAX_FAILS_PER_IP || globalFails.length >= MAX_FAILS_GLOBAL
  );
}

export function recordFailure(ip: string) {
  const now = Date.now();
  globalFails.push(now);
  failsByIp.set(ip, [...recent(failsByIp.get(ip), now), now]);
}

export function clearFailures(ip: string) {
  failsByIp.delete(ip);
}
