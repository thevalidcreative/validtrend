import { Router } from "express";
import { z } from "zod";
import { features } from "../config.ts";
import { COMMERCIAL, COUNTRIES, NICHES, PLATFORMS, SOURCES, STATUSES, TYPES } from "../constants.ts";
import { query } from "../db.ts";
import { cardPng } from "../lib/card.ts";
import { ideasFor } from "../lib/ideas.ts";
import { ensureVisitor, ipHash, visitorId } from "../lib/identity.ts";
import { canonicalUrl, hasLink, urlKey } from "../lib/urls.ts";
import { getTrend, history, listTrends, rescore, trendPath } from "../trends.ts";
import { idOf, limit, line, parse, Problem } from "./http.ts";

const VOTES_PER_NETWORK = 5;
const REPORTS_TO_HIDE = 3;

const choice = <T extends readonly [string, ...string[]]>(values: T, name: string) =>
  z.enum(values, { error: `That ${name} is not one we know.` });
const country = z.string().toUpperCase().refine((code) => COUNTRIES.has(code), "That country is not one we know.");
const blank = <T extends z.ZodType>(schema: T) => z.preprocess((value) => (value === "" ? undefined : value), schema.optional());

export const listSchema = z.object({
  q: blank(z.string().max(100, "Search for 100 characters or fewer.")),
  type: blank(choice(TYPES, "type")),
  platform: blank(choice([...PLATFORMS, "wikipedia"], "platform")),
  niche: blank(choice(NICHES, "niche")),
  country: blank(country),
  status: blank(choice(STATUSES, "status")),
  source: blank(choice(SOURCES, "source")),
  days: blank(z.coerce.number({ error: "Days must be a number." }).int().min(1).max(365)),
  sort: blank(choice(["score", "newest", "votes"] as const, "order")),
  page: blank(z.coerce.number({ error: "Page must be a number." }).int().min(1).max(500)),
  limit: blank(z.coerce.number({ error: "Limit must be a number." }).int().min(1).max(50)),
});

const submitSchema = z.object({
  type: choice(TYPES, "type"),
  platform: choice(PLATFORMS, "platform").default("tiktok"),
  title: line("Title", 4, 100),
  url: z.string().max(500, "That link is too long.").optional().default(""),
  description: line("Reason", 10, 280),
  niche: choice(NICHES, "niche"),
  countries: z.array(country).max(5, "Choose up to 5 countries.").default([]),
  tags: z.array(z.string().max(60).transform((tag) => tag.toLowerCase().replace(/[^\p{L}\p{N}_]/gu, "").slice(0, 30)))
    .max(5, "Use up to 5 tags.").default([]).transform((tags) => [...new Set(tags.filter(Boolean))]),
  commercial_use: choice(COMMERCIAL, "answer").default("unknown"),
  submitted_by: z.string().max(40, "Your name can be at most 40 characters.").optional().default(""),
  website: z.string().optional(),
});

const reportSchema = z.object({ reason: line("Reason", 4, 200) });
const spamLimit = limit(40, 10, "That is a lot at once. Try again in ten minutes.");

export const trends = Router();

trends.get("/", async (req, res) => {
  res.json(await listTrends({ ...parse(listSchema, req.query), visitor: visitorId(req) }));
});

trends.post("/", limit(6, 60, "You can send 6 trends an hour. Try again later."), async (req, res) => {
  if (!features.submissions) throw new Problem(503, "Submissions are closed until this site has a moderator.");
  const input = parse(submitSchema, req.body);
  // People never see this box. Bots fill it in, and get a polite answer that does nothing.
  if (input.website) return void res.status(201).json({ pending: true });
  if (hasLink(`${input.title} ${input.description} ${input.submitted_by}`)) {
    throw new Problem(400, "Put links in the link box only.", { field: "description" });
  }

  let url: string | null = null;
  if (input.url.trim()) {
    url = canonicalUrl(input.platform, input.url);
    if (!url) throw new Problem(400, `That does not look like a ${{ tiktok: "TikTok", youtube: "YouTube", instagram: "Instagram" }[input.platform]} link.`, { field: "url" });
  } else if (!["topic", "format"].includes(input.type)) {
    throw new Problem(400, "Add a link to an example.", { field: "url" });
  }

  const key = url && urlKey(url);
  const visitor = ensureVisitor(req, res);
  const { rows } = await query<{ id: number }>(
    `INSERT INTO trends (type, platform, title, url, url_key, description, niche, countries, tags, commercial_use, submitted_by, visitor_id, moderation)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'pending')
     ON CONFLICT (url_key) WHERE url_key IS NOT NULL AND moderation IN ('pending', 'approved') DO NOTHING RETURNING id`,
    [
      input.type, input.platform, input.title, url, key, input.description, input.niche, [...new Set(input.countries)],
      input.tags, input.type === "sound" ? input.commercial_use : "unknown", input.submitted_by.replace(/\p{Cc}/gu, "").trim() || "Anonymous", visitor,
    ],
  );
  if (!rows[0]) {
    const existing = await query<{ id: number; title: string; moderation: string }>(
      "SELECT id, title, moderation FROM trends WHERE url_key = $1 AND moderation IN ('pending', 'approved')", [key],
    );
    const match = existing.rows[0];
    throw match?.moderation === "approved"
      ? new Problem(409, "Someone already added this one. Vote for it instead.", { path: trendPath(match) })
      : new Problem(409, "Someone already sent this one. It is waiting for review.");
  }
  res.status(201).json({ pending: true });
});

async function visible(id: number, visitor: string | null = null) {
  const trend = await getTrend(id, visitor);
  if (!trend) throw new Problem(404, "We could not find that trend. It may have been removed.");
  return trend;
}

trends.get("/:id", async (req, res) => {
  const visitor = visitorId(req);
  const trend = await visible(idOf(req.params.id), visitor);
  const [chart, related, comments] = await Promise.all([
    history(trend),
    listTrends({ visitor, limit: 5, ...(trend.niche ? { niche: trend.niche } : { type: trend.type }) }),
    query(
      `SELECT id, name, body, created_at, visitor_id = $2::uuid AS mine FROM comments
       WHERE trend_id = $1 AND NOT hidden ORDER BY created_at DESC LIMIT 100`,
      [trend.id, visitor],
    ),
  ]);
  res.json({
    trend,
    history: chart,
    ideas: ideasFor({ type: trend.type, title: trend.title, niche: trend.niche, status: trend.status, source: trend.source.id }),
    related: related.trends.filter((other) => other.id !== trend.id).slice(0, 4),
    comments: comments.rows,
  });
});

trends.get("/:id/card.png", limit(60, 10, "Too many cards at once. Try again soon."), async (req, res) => {
  const png = await cardPng(await visible(idOf(req.params.id)));
  res.type("png").set("Cache-Control", "public, max-age=900").set("Cross-Origin-Resource-Policy", "cross-origin").send(png);
});

trends.put("/:id/vote", spamLimit, async (req, res) => {
  const { value } = parse(z.object({ value: z.union([z.literal(1), z.literal(-1), z.literal(0)], { error: "Vote 1, -1 or 0." }) }), req.body);
  const trend = await visible(idOf(req.params.id));
  const visitor = ensureVisitor(req, res);
  if (value === 0) {
    await query("DELETE FROM votes WHERE trend_id = $1 AND visitor_id = $2", [trend.id, visitor]);
  } else {
    const { rowCount } = await query(
      `INSERT INTO votes (trend_id, visitor_id, value, ip_hash)
       SELECT $1, $2, $3, $4
       WHERE (SELECT COUNT(*) FROM votes WHERE trend_id = $1 AND ip_hash = $4 AND visitor_id <> $2) < $5
       ON CONFLICT (trend_id, visitor_id) DO UPDATE SET
         created_at = CASE WHEN votes.value = EXCLUDED.value THEN votes.created_at ELSE NOW() END,
         value = EXCLUDED.value`,
      [trend.id, visitor, value, ipHash(req), VOTES_PER_NETWORK],
    );
    if (!rowCount) throw new Problem(429, "Your network has already voted several times on this trend.");
  }
  // Imported rows keep the time their source was last read.
  await query("UPDATE trends SET updated_at = NOW() WHERE id = $1 AND source = 'community'", [trend.id]);
  await rescore([trend.id]);
  res.json({ trend: await visible(trend.id, visitor) });
});

trends.put("/:id/save", spamLimit, async (req, res) => {
  const { saved } = parse(z.object({ saved: z.boolean({ error: "Say whether to save it." }) }), req.body);
  const trend = await visible(idOf(req.params.id));
  const visitor = ensureVisitor(req, res);
  if (saved) {
    await query("INSERT INTO saves (visitor_id, trend_id, saved_status) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING", [visitor, trend.id, trend.status]);
  } else {
    await query("DELETE FROM saves WHERE visitor_id = $1 AND trend_id = $2", [visitor, trend.id]);
  }
  res.json({ saved });
});

trends.post("/:id/comments", limit(10, 10, "You can post 10 comments in ten minutes."), async (req, res) => {
  if (!features.submissions) throw new Problem(503, "Comments are closed until this site has a moderator.");
  const input = parse(z.object({
    body: line("Comment", 2, 500),
    name: z.string().max(40, "Your name can be at most 40 characters.").optional().default(""),
    website: z.string().optional(),
  }), req.body);
  const trend = await visible(idOf(req.params.id));
  if (input.website) return void res.status(201).json({ comment: null });
  if (hasLink(`${input.body} ${input.name}`)) throw new Problem(400, "Links are not allowed in comments.");
  const visitor = ensureVisitor(req, res);
  const { rows } = await query(
    `INSERT INTO comments (trend_id, visitor_id, ip_hash, name, body)
     SELECT $1, $2, $3, $4, $5
     WHERE NOT EXISTS (SELECT 1 FROM comments WHERE ip_hash = $3 AND body = $5 AND created_at > NOW() - INTERVAL '1 day')
     RETURNING id, name, body, created_at, TRUE AS mine`,
    [trend.id, visitor, ipHash(req), input.name.replace(/\p{Cc}/gu, "").trim() || "Anonymous", input.body],
  );
  if (!rows[0]) throw new Problem(409, "You already posted that comment.");
  res.status(201).json({ comment: rows[0] });
});

trends.post("/:id/report", spamLimit, async (req, res) => {
  const { reason } = parse(reportSchema, req.body);
  const trend = await visible(idOf(req.params.id));
  await report("trend", trend.id, reason, ensureVisitor(req, res), ipHash(req));
  res.status(201).json({ ok: true });
});

const report = (type: string, id: number, reason: string, visitor: string, ip: string) =>
  query(
    "INSERT INTO reports (target_type, target_id, reason, visitor_id, ip_hash) VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING",
    [type, id, reason, visitor, ip],
  );

export const comments = Router();

comments.delete("/:id", spamLimit, async (req, res) => {
  const { rowCount } = await query("DELETE FROM comments WHERE id = $1 AND visitor_id = $2::uuid", [idOf(req.params.id), visitorId(req)]);
  if (!rowCount) throw new Problem(404, "We could not find that comment.");
  res.json({ ok: true });
});

comments.post("/:id/report", spamLimit, async (req, res) => {
  const { reason } = parse(reportSchema, req.body);
  const id = idOf(req.params.id);
  const found = await query("SELECT 1 FROM comments WHERE id = $1 AND NOT hidden", [id]);
  if (!found.rowCount) throw new Problem(404, "We could not find that comment.");
  await report("comment", id, reason, ensureVisitor(req, res), ipHash(req));
  // Counted per network, so one person with several browsers cannot hide a comment alone.
  await query(
    `UPDATE comments SET hidden = TRUE WHERE id = $1 AND
     (SELECT COUNT(DISTINCT ip_hash) FROM reports WHERE target_type = 'comment' AND target_id = $1 AND resolved_at IS NULL) >= $2`,
    [id, REPORTS_TO_HIDE],
  );
  res.status(201).json({ ok: true });
});
