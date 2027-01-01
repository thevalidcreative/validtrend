import { z } from "zod";
import { config } from "../config.ts";
import { COUNTRIES } from "../constants.ts";
import { query } from "../db.ts";
import { statusOf } from "../score.ts";
import { getJson, HttpError } from "./http.ts";

const API = "https://wikimedia.org/api/rest_v1/metrics/pageviews";
const PROJECT = "en.wikipedia";
const PER_COUNTRY = 60;
const MAX_ARTICLES = 120;
const TRACK_DAYS = 21;

const topSchema = z.object({
  items: z.array(z.object({
    articles: z.array(z.object({ article: z.string(), project: z.string(), rank: z.number() })),
  })).min(1),
});
const historySchema = z.object({
  items: z.array(z.object({ timestamp: z.string().regex(/^\d{10}$/), views: z.number().int().nonnegative() })),
});

const NOT_TOPICS =
  /^(Main_Page|Wikipedia|Wiki|-|Search|index\.html|Undefined|\.?xxx.*|porn.*|xhamster|xvideos|xnxx|sex|deaths_in_.*|list_of_.*|\d{4})$/i;
const NAMESPACE = /^(Special|Wikipedia|Portal|File|Help|Category|Template|Talk|User|Draft|Module|MediaWiki)(_talk)?:/i;
export const isTopic = (article: string) => !NOT_TOPICS.test(article) && !NAMESPACE.test(article) && !/porn/i.test(article);

const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000);
const compact = (date: Date) => date.toISOString().slice(0, 10).replaceAll("-", "");

/** Yesterday's list may not be ready yet, so this looks back up to three days. */
async function topArticles(country: string) {
  for (let back = 1; back <= 3; back++) {
    const day = daysAgo(back).toISOString().slice(0, 10).replaceAll("-", "/");
    try {
      const data = topSchema.parse(await getJson(`${API}/top-per-country/${country}/all-access/${day}`));
      return data.items[0]!.articles
        .filter((entry) => entry.project === PROJECT && isTopic(entry.article))
        .sort((a, b) => a.rank - b.rank)
        .slice(0, PER_COUNTRY);
    } catch (error) {
      if (!(error instanceof HttpError && error.status === 404)) throw error;
    }
  }
  return [];
}

async function articleHistory(article: string) {
  const range = `${compact(daysAgo(30))}/${compact(daysAgo(1))}`;
  try {
    const data = historySchema.parse(
      await getJson(`${API}/per-article/${PROJECT}/all-access/user/${encodeURIComponent(article)}/daily/${range}`),
    );
    return data.items.map((item) => ({
      day: `${item.timestamp.slice(0, 4)}-${item.timestamp.slice(4, 6)}-${item.timestamp.slice(6, 8)}`,
      views: item.views,
    }));
  } catch (error) {
    if (error instanceof HttpError && error.status === 404) return [];
    throw error;
  }
}

/**
 * Finds Wikipedia articles that many people suddenly started reading.
 * Being popular is not enough: a page joins the board only if it is well above
 * its own usual level, which keeps out pages that are always busy.
 */
export async function importWikipedia() {
  const found = new Map<string, { countries: string[]; rank: number }>();
  for (const country of config.wikipedia.countries.filter((code) => COUNTRIES.has(code))) {
    for (const { article, rank } of await topArticles(country)) {
      const entry = found.get(article) ?? { countries: [], rank };
      entry.countries.push(country);
      entry.rank = Math.min(entry.rank, rank);
      found.set(article, entry);
    }
  }
  if (!found.size) throw new Error("Wikimedia returned no articles for the chosen countries.");

  const tracked = await query<{ external_id: string }>(
    "SELECT external_id FROM trends WHERE source = 'wikipedia' AND NOT is_demo AND spotted_at > NOW() - $1 * INTERVAL '1 day'",
    [TRACK_DAYS],
  );
  const known = new Set(tracked.rows.map((row) => row.external_id));
  const fresh = [...found].sort((a, b) => a[1].rank - b[1].rank).slice(0, MAX_ARTICLES).map(([article]) => article);

  let saved = 0;
  // One request at a time, as Wikimedia asks.
  for (const article of new Set([...known, ...fresh])) {
    const points = await articleHistory(article);
    if (!points.length) continue;
    const status = statusOf(points.map((point) => point.views), 1000);
    if (!known.has(article) && status !== "rising" && status !== "peaking") continue;

    const entry = found.get(article);
    const { rows } = await query<{ id: number }>(
      `INSERT INTO trends (type, title, url, platform, source, external_id, countries, source_rank, submitted_by, commercial_use)
       VALUES ('topic', $1, $2, 'wikipedia', 'wikipedia', $3, $4, $5, NULL, 'unknown')
       ON CONFLICT (source, external_id) WHERE external_id IS NOT NULL DO UPDATE SET
         countries = CASE WHEN $4::text[] = '{}' THEN trends.countries ELSE $4 END,
         source_rank = $5,
         updated_at = NOW(),
         -- Something that returns after weeks away counts as newly spotted.
         spotted_at = CASE WHEN trends.updated_at < NOW() - $6 * INTERVAL '1 day' THEN NOW() ELSE trends.spotted_at END
       RETURNING id`,
      [
        article.replaceAll("_", " "),
        `https://en.wikipedia.org/wiki/${encodeURIComponent(article)}`,
        article, entry?.countries ?? [], entry?.rank ?? null, TRACK_DAYS,
      ],
    );
    await query(
      `INSERT INTO trend_points (trend_id, day, value)
       SELECT $1, day, value FROM UNNEST($2::date[], $3::int[]) AS p(day, value)
       ON CONFLICT (trend_id, day) DO UPDATE SET value = EXCLUDED.value`,
      [rows[0]!.id, points.map((point) => point.day), points.map((point) => point.views)],
    );
    saved++;
  }
  return saved;
}
