import { readFile } from "node:fs/promises";
import { expect, test } from "vitest";

test("upgrading a version 1 database keeps the data and sets unsafe rows aside", async () => {
  process.env.DATABASE_URL += "_upgrade";
  const { migrate, pool, query } = await import("../src/db.ts");
  const { browser } = await import("./helpers.ts");
  try {
    await query(await readFile(new URL("../migrations/001_initial.sql", import.meta.url), "utf8"));
    await query(`INSERT INTO trends (type, title, url, tags, created_at) VALUES
      ('video', 'Old good trend', 'https://www.tiktok.com/@a/video/1', '{old}', '2025-06-20'),
      ('banana', 'Old script link', 'javascript:alert(1)', NULL, '2025-06-21')`);
    await query("INSERT INTO subscribers (email) VALUES ('old@example.com')");

    const applied: string[] = [];
    await migrate((line) => applied.push(line));
    expect(applied).toEqual(["Applied 001_initial.sql", "Applied 002_trend_tool.sql"]);
    await migrate((line) => applied.push(line));
    expect(applied).toHaveLength(2);

    const { rows } = await query("SELECT title, moderation, spotted_at FROM trends ORDER BY id");
    expect(rows.map((row) => [row.title, row.moderation])).toEqual([["Old good trend", "approved"], ["Old script link", "pending"]]);
    expect(rows[0]!.spotted_at.getFullYear()).toBe(2025);
    expect((await query("SELECT confirmed_at FROM subscribers")).rows).toEqual([{ confirmed_at: null }]);
    const list = await browser().get("/api/trends?type=video").expect(200);
    expect(list.body.trends).toMatchObject([{ title: "Old good trend", tags: ["old"] }]);
  } finally {
    await pool.end();
  }
});
