import { randomUUID } from "node:crypto";
import { query } from "./db.ts";
import { rescore } from "./trends.ts";

type Demo = [type: string, platform: string, title: string, description: string, niche: string, countries: string[], ageDays: number, votesPerDay: number[], down: number, commercial?: string];

// Invented examples. Votes are listed oldest day first.
const COMMUNITY: Demo[] = [
  ["sound", "tiktok", "Kitchen clatter beat", "Cooks are cutting their prep clips to the pan hits. Works best with four quick shots.", "food", ["NG", "GB"], 6, [1, 2, 2, 4, 9, 19], 1, "yes"],
  ["format", "tiktok", "Three rooms, one song", "One song carries on as the camera walks through three rooms with three outfits.", "fashion", [], 9, [2, 4, 7, 12, 17, 16, 18, 17], 4],
  ["hashtag", "tiktok", "#SlowSunday", "Quiet, uncut morning clips. Small home accounts are doing well with it.", "home", ["US", "CA"], 12, [3, 9, 15, 14, 8, 5, 3, 2, 1, 1], 9],
  ["video", "youtube", "Coach explains it in one drill", "Short drill videos with a single correction, filmed from the side.", "sport", ["GB", "ZA"], 5, [1, 1, 3, 6, 11], 0],
  ["sound", "instagram", "Rainy window piano loop", "A soft loop used under study desks and book stacks.", "books", ["IN"], 8, [5, 6, 5, 6, 6, 5, 6], 2, "no"],
  ["format", "tiktok", "Tell me without saying it: my job", "Workers show one object and let viewers guess the job.", "comedy", ["NG"], 4, [2, 3, 8, 15], 1],
  ["topic", "tiktok", "Repairing instead of buying", "Mending clips, with the cost of a new one shown at the end.", "fashion", [], 0.3, [1], 0],
];
const TOPICS: [title: string, countries: string[], views: number[]][] = [
  ["Example comet", ["US", "GB", "AU"], [3100, 2900, 3000, 3300, 3200, 3100, 9800, 41000, 96000]],
  ["Example film premiere", ["US", "IN"], [22000, 24000, 30000, 88000, 140000, 131000, 128000]],
  ["Example cup final", ["NG", "ZA", "GB"], [9000, 11000, 15000, 160000, 210000, 74000, 31000]],
];

const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000);

/** Fills an empty board for local work. Every row is marked, and never reaches RSS, the API or email. */
export async function seedDemo() {
  await query("DELETE FROM trends WHERE is_demo");
  for (const [type, platform, title, description, niche, countries, age, days, down, commercial] of COMMUNITY) {
    const { rows } = await query<{ id: number }>(
      `INSERT INTO trends (type, platform, title, description, niche, countries, tags, submitted_by, spotted_at, updated_at, is_demo, commercial_use)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'Demo', $8, NOW(), TRUE, $9) RETURNING id`,
      [type, platform, title, description, niche, countries, [niche], daysAgo(age), commercial ?? "unknown"],
    );
    const votes = days.flatMap((count, i) => Array.from({ length: count }, () => ({ value: 1, at: daysAgo(days.length - 1 - i + 0.25) })));
    votes.push(...Array.from({ length: down }, () => ({ value: -1, at: daysAgo(0.5) })));
    await query(
      `INSERT INTO votes (trend_id, visitor_id, value, ip_hash, created_at)
       SELECT $1, v, value, 'demo', at FROM UNNEST($2::uuid[], $3::int[], $4::timestamptz[]) AS x(v, value, at)`,
      [rows[0]!.id, votes.map(() => randomUUID()), votes.map((vote) => vote.value), votes.map((vote) => vote.at)],
    );
  }
  for (const [title, countries, views] of TOPICS) {
    const { rows } = await query<{ id: number }>(
      `INSERT INTO trends (type, platform, source, title, countries, spotted_at, is_demo) VALUES ('topic', 'wikipedia', 'wikipedia', $1, $2, $3, TRUE) RETURNING id`,
      [title, countries, daysAgo(2)],
    );
    await query(
      "INSERT INTO trend_points (trend_id, day, value) SELECT $1, day, value FROM UNNEST($2::date[], $3::int[]) AS p(day, value)",
      [rows[0]!.id, views.map((_, i) => daysAgo(views.length - i).toISOString().slice(0, 10)), views],
    );
  }
  await rescore();
  return COMMUNITY.length + TOPICS.length;
}
