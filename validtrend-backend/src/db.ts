import { readdir, readFile } from "node:fs/promises";
import pg from "pg";
import { config } from "./config.ts";

// DATE columns stay as "YYYY-MM-DD" text, so time zones cannot shift the day.
pg.types.setTypeParser(1082, (value) => value);

export const pool = new pg.Pool({
  ...config.db,
  ...(config.dbSsl ? { ssl: true } : {}),
});
pool.on("error", (error) => console.error("Idle database connection failed:", error.message));

export const query = <Row extends pg.QueryResultRow>(text: string, values: unknown[] = []) =>
  pool.query<Row>(text, values);

/** Runs `work` while holding a database-wide lock, or skips it if another server has the lock. */
export async function withLock<T>(name: string, work: () => Promise<T>): Promise<T | undefined> {
  const client = await pool.connect();
  try {
    const { rows } = await client.query("SELECT pg_try_advisory_lock(hashtext($1)) AS locked", [name]);
    if (!rows[0].locked) return undefined;
    try {
      return await work();
    } finally {
      await client.query("SELECT pg_advisory_unlock(hashtext($1))", [name]);
    }
  } finally {
    client.release();
  }
}

export async function migrate(log: (line: string) => void = () => {}) {
  const folder = new URL("../migrations/", import.meta.url);
  const files = (await readdir(folder)).filter((file) => file.endsWith(".sql")).sort();
  const client = await pool.connect();
  try {
    await client.query("SELECT pg_advisory_lock(hashtext('validtrend-migrate'))");
    await client.query(
      "CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW())",
    );
    const { rows } = await client.query<{ name: string }>("SELECT name FROM schema_migrations");
    const applied = new Set(rows.map((row) => row.name));
    for (const file of files) {
      if (applied.has(file)) continue;
      const sql = await readFile(new URL(file, folder), "utf8");
      try {
        await client.query("BEGIN");
        await client.query(sql);
        await client.query("INSERT INTO schema_migrations (name) VALUES ($1)", [file]);
        await client.query("COMMIT");
        log(`Applied ${file}`);
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      }
    }
  } finally {
    await client.query("SELECT pg_advisory_unlock(hashtext('validtrend-migrate'))").catch(() => {});
    client.release();
  }
}
