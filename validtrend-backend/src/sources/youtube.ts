import { z } from "zod";
import { config } from "../config.ts";
import { COUNTRIES } from "../constants.ts";
import { query } from "../db.ts";
import { getJson } from "./http.ts";

const schema = z.object({
  items: z.array(z.object({
    id: z.string().regex(/^[\w-]+$/),
    snippet: z.object({ title: z.string(), channelTitle: z.string(), categoryId: z.string().optional() }),
  })),
});
const NICHE: Record<string, string> = { 1: "film-tv", 10: "music", 17: "sport", 20: "gaming", 28: "tech" };

/**
 * Copies YouTube's own "most popular" chart. YouTube's policies do not allow
 * new metrics made from its data, so view counts are never requested or stored
 * and any ValidTrend score comes only from votes here. Anything not refreshed
 * in 7 days is deleted, well inside the 30-day limit.
 */
export async function importYouTube() {
  const videos = new Map<string, { title: string; channel: string; niche: string | null; rank: number; countries: string[] }>();
  for (const country of config.youtube.countries.filter((code) => COUNTRIES.has(code))) {
    const params = new URLSearchParams({
      part: "snippet", chart: "mostPopular", regionCode: country, maxResults: "20", key: config.youtube.apiKey,
    });
    const data = schema.parse(await getJson(`https://www.googleapis.com/youtube/v3/videos?${params}`));
    data.items.forEach((item, index) => {
      const entry = videos.get(item.id) ?? {
        title: item.snippet.title,
        channel: item.snippet.channelTitle,
        niche: NICHE[item.snippet.categoryId ?? ""] ?? null,
        rank: index + 1,
        countries: [],
      };
      entry.rank = Math.min(entry.rank, index + 1);
      entry.countries.push(country);
      videos.set(item.id, entry);
    });
  }

  await query("UPDATE trends SET source_rank = NULL WHERE source = 'youtube' AND NOT is_demo");
  for (const [id, video] of videos) {
    await query(
      `INSERT INTO trends (type, title, url, platform, source, external_id, countries, source_rank, niche, submitted_by)
       VALUES ('video', $1, $2, 'youtube', 'youtube', $3, $4, $5, $6, $7)
       ON CONFLICT (source, external_id) WHERE external_id IS NOT NULL DO UPDATE SET
         title = EXCLUDED.title, countries = EXCLUDED.countries, source_rank = EXCLUDED.source_rank,
         submitted_by = EXCLUDED.submitted_by, updated_at = NOW()`,
      [video.title, `https://www.youtube.com/watch?v=${id}`, id, video.countries, video.rank, video.niche, video.channel],
    );
  }
  await expireYouTube();
  return videos.size;
}

/** Also runs on its own every day, so stale data goes even if the key stops working. */
export const expireYouTube = () =>
  query("DELETE FROM trends WHERE source = 'youtube' AND NOT is_demo AND updated_at < NOW() - INTERVAL '7 days'");
