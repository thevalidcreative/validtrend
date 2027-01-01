import { Router } from "express";
import { z } from "zod";
import { config, features } from "../config.ts";
import { NICHES, TYPES } from "../constants.ts";
import { query } from "../db.ts";
import { endAdminSession, isAdmin, requireAdmin, sameText, startAdminSession } from "../lib/identity.ts";
import { safeUrl } from "../lib/urls.ts";
import { runImport, sourceStatus } from "../sources/run.ts";
import { rescore, trendPath } from "../trends.ts";
import { idOf, limit, line, parse, Problem } from "./http.ts";

export const admin = Router();

admin.get("/session", (req, res) => {
  res.json({ available: Boolean(config.adminPassword), signed_in: isAdmin(req) });
});

admin.post("/session", limit(10, 15, "Too many tries. Wait 15 minutes."), (req, res) => {
  if (!config.adminPassword) throw new Problem(503, "Set ADMIN_PASSWORD on the server to open the admin area.");
  const { password } = parse(z.object({ password: z.string({ error: "Enter the password." }).max(500) }), req.body);
  if (!sameText(password, config.adminPassword)) throw new Problem(401, "That password is not right.");
  startAdminSession(res);
  res.json({ ok: true });
});

admin.delete("/session", (_req, res) => {
  endAdminSession(res);
  res.json({ ok: true });
});

admin.use(requireAdmin);

const log = (action: string, type: string, id: number) =>
  query("INSERT INTO moderation_log (action, target_type, target_id) VALUES ($1, $2, $3)", [action, type, id]);
const resolve = (type: string, id: number) =>
  query("UPDATE reports SET resolved_at = NOW() WHERE target_type = $1 AND target_id = $2 AND resolved_at IS NULL", [type, id]);

admin.get("/overview", async (_req, res) => {
  const [pending, trendReports, commentReports, runs, counts, history] = await Promise.all([
    query(`SELECT id, type, platform, title, url, description, niche, countries, tags, commercial_use, submitted_by, spotted_at
           FROM trends WHERE moderation = 'pending' ORDER BY spotted_at LIMIT 100`),
    query(`SELECT t.id, t.title, t.moderation, COUNT(*)::int AS reports, ARRAY_AGG(r.reason ORDER BY r.created_at DESC) AS reasons
           FROM reports r JOIN trends t ON t.id = r.target_id WHERE r.target_type = 'trend' AND r.resolved_at IS NULL
           GROUP BY t.id ORDER BY reports DESC LIMIT 100`),
    query(`SELECT c.id, c.body, c.name, c.hidden, t.id AS trend_id, t.title AS trend_title, COUNT(*)::int AS reports,
             ARRAY_AGG(r.reason ORDER BY r.created_at DESC) AS reasons
           FROM reports r JOIN comments c ON c.id = r.target_id JOIN trends t ON t.id = c.trend_id
           WHERE r.target_type = 'comment' AND r.resolved_at IS NULL GROUP BY c.id, t.id ORDER BY reports DESC LIMIT 100`),
    query("SELECT source, ok, items, message, finished_at FROM source_runs ORDER BY finished_at DESC LIMIT 10"),
    query(`SELECT (SELECT COUNT(*)::int FROM trends WHERE moderation = 'approved' AND NOT is_demo) AS trends,
             (SELECT COUNT(*)::int FROM trends WHERE is_demo) AS demo,
             (SELECT COUNT(*)::int FROM votes) AS votes,
             (SELECT COUNT(*)::int FROM subscribers WHERE confirmed_at IS NOT NULL AND unsubscribed_at IS NULL) AS subscribers`),
    query("SELECT action, target_type, target_id, created_at FROM moderation_log ORDER BY id DESC LIMIT 20"),
  ]);
  res.json({
    pending: pending.rows.map((row) => ({ ...row, url: safeUrl(row.url) })),
    reported_trends: trendReports.rows.map((row) => ({ ...row, path: trendPath(row as { id: number; title: string }) })),
    reported_comments: commentReports.rows,
    runs: runs.rows,
    counts: counts.rows[0],
    log: history.rows,
    sources: await sourceStatus(),
    email_on: features.email,
  });
});

admin.post("/trends/:id", async (req, res) => {
  const id = idOf(req.params.id);
  const input = parse(z.object({
    action: z.enum(["approve", "reject", "hide", "dismiss"], { error: "Unknown action." }),
    title: line("Title", 1, 100).optional(),
    niche: z.enum(NICHES, { error: "Unknown niche." }).optional(),
    type: z.enum(TYPES, { error: "Unknown type." }).optional(),
  }), req.body);
  if (input.action !== "dismiss") {
    const moderation = { approve: "approved", reject: "rejected", hide: "hidden" }[input.action];
    try {
      const { rowCount } = await query(
        "UPDATE trends SET moderation = $2, title = COALESCE($3, title), niche = COALESCE($4, niche), type = COALESCE($5, type), updated_at = NOW() WHERE id = $1",
        [id, moderation, input.title ?? null, input.niche ?? null, input.type ?? null],
      );
      if (!rowCount) throw new Problem(404, "We could not find that trend.");
    } catch (error) {
      if ((error as { code?: string }).code === "23505") throw new Problem(409, "Another trend already uses this link.");
      throw error;
    }
    if (input.action === "approve") await rescore([id]);
  }
  await resolve("trend", id);
  await log(input.action, "trend", id);
  res.json({ ok: true });
});

admin.post("/comments/:id", async (req, res) => {
  const id = idOf(req.params.id);
  const { action } = parse(z.object({ action: z.enum(["hide", "keep"], { error: "Unknown action." }) }), req.body);
  const { rowCount } = await query("UPDATE comments SET hidden = $2 WHERE id = $1", [id, action === "hide"]);
  if (!rowCount) throw new Problem(404, "We could not find that comment.");
  await resolve("comment", id);
  await log(action, "comment", id);
  res.json({ ok: true });
});

admin.post("/import", limit(6, 60, "You can run 6 imports an hour."), async (req, res) => {
  const { source } = parse(z.object({ source: z.enum(["wikipedia", "youtube"], { error: "Unknown source." }) }), req.body);
  res.json(await runImport(source));
});
