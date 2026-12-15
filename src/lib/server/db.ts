import mysql from "mysql2/promise";
import { env } from "$env/dynamic/private";

let pool: mysql.Pool | undefined;
let ready: Promise<void> | undefined;

/** Lazily create the pool so builds and unrelated pages don't need a database. */
export function getPool(): mysql.Pool {
  if (!pool) {
    for (const key of ["DB_HOST", "DB_USER", "DB_PASSWORD", "DB_NAME"]) {
      if (!env[key]) throw new Error(`${key} env var undefined`);
    }
    pool = mysql.createPool({
      host: env.DB_HOST,
      port: Number(env.DB_PORT || 3306),
      user: env.DB_USER,
      password: env.DB_PASSWORD,
      database: env.DB_NAME,
      connectionLimit: 5,
      charset: "utf8mb4",
      dateStrings: false,
      timezone: "Z",
    });
    // `timezone: "Z"` only tells the driver to read times as UTC. MySQL sends
    // TIMESTAMPs in the session's zone (the server default, which was UTC-8),
    // so every time came back 8 hours early. Make the session UTC to match.
    // The event hands over the callback-style connection, and it fires before
    // the first query is queued, so this SET always runs first.
    pool.on("connection", (conn) => {
      (conn as unknown as import("mysql2").Connection).query(
        "SET time_zone = '+00:00'",
        (err) => {
          if (err) console.error("Failed to set the session time zone", err);
        },
      );
    });
  }
  return pool;
}

/** Resolves once the schema exists. Safe to call repeatedly. */
export function ensureSchema(): Promise<void> {
  ready ??= getPool()
    .query(
      `CREATE TABLE IF NOT EXISTS audit_logs (
        id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        actor_name VARCHAR(255) NULL,
        actor_email VARCHAR(255) NULL,
        action VARCHAR(32) NOT NULL,
        participant_id VARCHAR(255) NULL,
        cell VARCHAR(64) NOT NULL,
        old_value TEXT NULL,
        new_value TEXT NULL,
        status ENUM('success','failed') NOT NULL,
        error TEXT NULL,
        INDEX idx_created_at (created_at),
        INDEX idx_participant (participant_id)
      ) DEFAULT CHARSET=utf8mb4`,
    )
    .then(() =>
      getPool().query(
        `CREATE TABLE IF NOT EXISTS passcodes (
          id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
          name VARCHAR(255) NOT NULL,
          code_hash CHAR(64) NOT NULL,
          created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          created_by VARCHAR(255) NULL,
          last_used_at TIMESTAMP(3) NULL,
          UNIQUE KEY uq_code_hash (code_hash)
        ) DEFAULT CHARSET=utf8mb4`,
      ),
    )
    .then(() => undefined)
    .catch((e) => {
      ready = undefined; // retry next time
      throw e;
    });
  return ready;
}
