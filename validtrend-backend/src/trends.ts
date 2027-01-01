import { query } from "./db.ts";
import type { Source, Status, TrendType } from "./constants.ts";
import { scoreTrend, type ScorePart } from "./score.ts";
import { safeUrl } from "./lib/urls.ts";

export interface TrendRow {
  id: number;
  type: TrendType;
  title: string;
  url: string | null;
  description: string | null;
  tags: string[] | null;
  submitted_by: string | null;
  platform: string;
  niche: string | null;
  countries: string[];
  commercial_use: string;
  moderation: string;
  source: Source;
  source_rank: number | null;
  is_demo: boolean;
  spotted_at: Date;
  updated_at: Date;
  score: number | null;
  score_parts: ScorePart[];
  trend_status: Status;
  up_votes: number;
  down_votes: number;
  comment_count: number;
  spark: number[];
  my_vote: number | null;
  saved: boolean;
}

const SOURCE_INFO = {
  community: { name: "ValidTrend community", url: null, licence: null },
  wikipedia: {
    name: "Wikimedia pageviews",
    url: "https://doc.wikimedia.org/generated-data-platform/aqs/analytics-api/",
    licence: "CC0 1.0",
  },
  youtube: { name: "YouTube most popular chart", url: "https://www.youtube.com", licence: null },
} as const;

export const slugify = (title: string) =>
  title.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "").slice(0, 60);
export const trendPath = (row: { id: number; title: string }) => {
  const slug = slugify(row.title);
  return `/t/${row.id}${slug ? `-${encodeURIComponent(slug)}` : ""}`;
};

export const toTrend = (row: TrendRow) => ({
  id: row.id,
  path: trendPath(row),
  type: row.type,
  title: row.title,
  url: safeUrl(row.url),
  description: row.description,
  tags: row.tags ?? [],
  submitted_by: row.submitted_by,
  platform: row.platform,
  niche: row.niche,
  countries: row.countries,
  commercial_use: row.commercial_use,
  source: { id: row.source, ...SOURCE_INFO[row.source], rank: row.source_rank },
  is_demo: row.is_demo,
  spotted_at: row.spotted_at,
  updated_at: row.updated_at,
  score: row.score,
  score_parts: row.score_parts,
  status: row.trend_status,
  votes: { up: row.up_votes, down: row.down_votes, mine: row.my_vote },
  comments: row.comment_count,
  spark: row.spark,
  saved: row.saved,
});
export type Trend = ReturnType<typeof toTrend>;

// Fourteen days of activity: page views for Wikipedia, "still hot" votes for the rest.
const SPARK = `CASE WHEN t.source = 'wikipedia'
  THEN ARRAY(SELECT value FROM (SELECT day, value FROM trend_points WHERE trend_id = t.id ORDER BY day DESC LIMIT 14) p ORDER BY day)
  ELSE ARRAY(SELECT COUNT(v.trend_id)::int FROM generate_series(13, 0, -1) n
    LEFT JOIN votes v ON v.trend_id = t.id AND v.value = 1
      AND v.created_at > NOW() - (n + 1) * INTERVAL '1 day' AND v.created_at <= NOW() - n * INTERVAL '1 day'
    WHERE n <= GREATEST(1, EXTRACT(EPOCH FROM NOW() - t.spotted_at) / 86400)
    GROUP BY n ORDER BY n DESC) END`;

/** Selects trends with everything a card needs. `$1` is always the visitor id. */
export const TREND_SELECT = `SELECT t.*,
  (SELECT COUNT(*)::int FROM votes WHERE trend_id = t.id AND value = 1) AS up_votes,
  (SELECT COUNT(*)::int FROM votes WHERE trend_id = t.id AND value = -1) AS down_votes,
  (SELECT COUNT(*)::int FROM comments WHERE trend_id = t.id AND NOT hidden) AS comment_count,
  ${SPARK} AS spark,
  (SELECT value::int FROM votes WHERE trend_id = t.id AND visitor_id = $1::uuid) AS my_vote,
  EXISTS (SELECT 1 FROM saves WHERE trend_id = t.id AND visitor_id = $1::uuid) AS saved
  FROM trends t`;

export interface ListOptions {
  visitor?: string | null;
  q?: string;
  type?: string;
  platform?: string;
  niche?: string;
  country?: string;
  status?: string;
  source?: string;
  days?: number;
  sort?: "score" | "newest" | "votes";
  page?: number;
  limit?: number;
  /** For RSS, the public API and email: no demo rows and nothing from YouTube's API. */
  redistributable?: boolean;
}

export async function listTrends(options: ListOptions) {
  const { page = 1, limit = 24 } = options;
  const values: unknown[] = [];
  const where = ["t.moderation = 'approved'"];
  const add = (sql: string, value: unknown) => {
    values.push(value);
    // The visitor id takes $1 in the full query, so filters start at $2.
    where.push(sql.replaceAll("?", `$${values.length + 1}`));
  };
  if (options.type) add("t.type = ?", options.type);
  if (options.platform) add("t.platform = ?", options.platform);
  if (options.niche) add("t.niche = ?", options.niche);
  if (options.status) add("t.trend_status = ?", options.status);
  if (options.source) add("t.source = ?", options.source);
  if (options.country) add("(t.countries = '{}' OR ? = ANY(t.countries))", options.country);
  if (options.days) add("t.spotted_at > NOW() - ? * INTERVAL '1 day'", options.days);
  if (options.redistributable) where.push("NOT t.is_demo AND t.source <> 'youtube'");
  const words = options.q?.toLowerCase().match(/[\p{L}\p{N}]+/gu)?.slice(0, 8);
  if (words?.length) {
    add("(t.search @@ to_tsquery('simple', ?)", words.map((word) => `${word}:*`).join(" & "));
    const first = where.pop()!;
    values.push(words);
    where.push(`${first} OR t.tags && $${values.length + 1}::text[])`);
  } else if (options.q?.trim()) {
    where.push("FALSE");
  }

  const order = {
    score: "t.score DESC NULLS LAST, t.spotted_at DESC",
    newest: "t.spotted_at DESC",
    votes: "up_votes DESC, t.spotted_at DESC",
  }[options.sort ?? "score"];
  const filter = where.join(" AND ");
  const visitor = options.visitor ?? null;
  const [items, total] = await Promise.all([
    query<TrendRow>(
      `${TREND_SELECT} WHERE ${filter} ORDER BY ${order}, t.id DESC LIMIT ${Number(limit)} OFFSET ${(Number(page) - 1) * Number(limit)}`,
      [visitor, ...values],
    ),
    query<{ total: number }>(
      `SELECT COUNT(*)::int AS total FROM trends t WHERE ($1::uuid IS NULL OR TRUE) AND ${filter}`,
      [visitor, ...values],
    ),
  ]);
  return { trends: items.rows.map(toTrend), total: total.rows[0]!.total, page, limit };
}

export async function getTrend(id: number, visitor: string | null = null) {
  const { rows } = await query<TrendRow>(`${TREND_SELECT} WHERE t.id = $2 AND t.moderation = 'approved'`, [visitor, id]);
  return rows[0] ? toTrend(rows[0]) : null;
}

/** Daily activity for the trend page's chart. */
export async function history(trend: Trend) {
  if (trend.source.id === "wikipedia") {
    const { rows } = await query<{ day: string; value: number }>(
      "SELECT day, value FROM trend_points WHERE trend_id = $1 AND day > CURRENT_DATE - 32 ORDER BY day",
      [trend.id],
    );
    return { unit: "Page views a day, English Wikipedia, worldwide", points: rows };
  }
  const { rows } = await query<{ day: string; value: number }>(
    `SELECT d::date AS day, COUNT(v.trend_id)::int AS value
     FROM generate_series(GREATEST(CURRENT_DATE - 29, $2::date), CURRENT_DATE, '1 day') d
     LEFT JOIN votes v ON v.trend_id = $1 AND v.value = 1 AND v.created_at::date = d::date
     GROUP BY d ORDER BY d`,
    [trend.id, trend.spotted_at],
  );
  return { unit: "“Still hot” votes a day on ValidTrend", points: rows };
}

/** Recalculates scores. Runs after each vote for one trend, and hourly for all, because age counts. */
export async function rescore(ids?: number[]) {
  const { rows } = await query<TrendRow>(
    `${TREND_SELECT} WHERE t.moderation = 'approved' ${ids ? "AND t.id = ANY($2)" : ""}`,
    ids ? [null, ids] : [null],
  );
  const results = rows.map((row) => ({
    id: row.id,
    ...scoreTrend({
      source: row.source,
      ageDays: (Date.now() - row.spotted_at.getTime()) / 86_400_000,
      upVotes: row.up_votes,
      downVotes: row.down_votes,
      series: row.spark,
    }),
  }));
  await query(
    `UPDATE trends t SET score = r.score, trend_status = r.status, score_parts = r.parts
     FROM jsonb_to_recordset($1::jsonb) AS r(id int, score int, status text, parts jsonb) WHERE t.id = r.id`,
    [JSON.stringify(results)],
  );
  return results.length;
}
