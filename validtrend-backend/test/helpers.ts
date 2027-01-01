import supertest from "supertest";
import { createApp } from "../src/app.ts";
import { query } from "../src/db.ts";

export const app = createApp("/nowhere");
/** A browser: it keeps its cookies. */
export const browser = () => supertest.agent(app);

export async function reset() {
  await query("TRUNCATE trends, subscribers, collections, reports, source_runs, moderation_log RESTART IDENTITY CASCADE");
}

export async function addTrend(values: Record<string, unknown> = {}) {
  const row = { type: "topic", title: "A test trend", platform: "tiktok", ...values };
  const keys = Object.keys(row);
  const { rows } = await query<{ id: number }>(
    `INSERT INTO trends (${keys.join(",")}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(",")}) RETURNING id`,
    Object.values(row),
  );
  return rows[0]!.id;
}

export const submission = {
  type: "sound", platform: "tiktok", title: "Pan hit beat", url: "https://www.tiktok.com/music/beat-123?lang=en",
  description: "Cooks are cutting clips to it.", niche: "food", countries: ["NG"], tags: ["#Cooking", "beat"], commercial_use: "yes",
};

export async function adminBrowser() {
  const agent = browser();
  await agent.post("/api/admin/session").send({ password: "correct horse battery" }).expect(200);
  return agent;
}
