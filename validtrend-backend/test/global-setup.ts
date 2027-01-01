import { readFile } from "node:fs/promises";
import pg from "pg";

/** Starts from a version 1 database with data in it, so every run also tests the upgrade. */
export default async function setup() {
  const address = process.env.TEST_DATABASE_URL ?? "postgres://vt:vt@127.0.0.1:5432/validtrend_test";
  const name = new URL(address).pathname.slice(1);
  if (!/^\w*test\w*$/.test(name)) throw new Error("The test database name must contain 'test', because it is wiped.");
  const server = new pg.Client({ connectionString: address.replace(/\/\w+$/, "/postgres") });
  await server.connect();
  await server.query(`DROP DATABASE IF EXISTS ${name}`);
  await server.query(`CREATE DATABASE ${name}`);
  await server.end();

  const db = new pg.Client({ connectionString: address });
  await db.connect();
  await db.query(await readFile(new URL("../migrations/001_initial.sql", import.meta.url), "utf8"));
  await db.query(`INSERT INTO trends (type, title, url, tags, created_at) VALUES
    ('video', 'Old good trend', 'https://www.tiktok.com/@a/video/1', '{old}', '2025-06-20'),
    ('banana', 'Old script link', 'javascript:alert(1)', NULL, '2025-06-21')`);
  await db.query("INSERT INTO subscribers (email) VALUES ('old@example.com')");
  await db.end();
}
