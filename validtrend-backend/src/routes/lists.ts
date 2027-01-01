import { Router, type Request } from "express";
import { z } from "zod";
import { query } from "../db.ts";
import { ensureVisitor, visitorId } from "../lib/identity.ts";
import { toTrend, TREND_SELECT, type TrendRow } from "../trends.ts";
import { idOf, limit, line, parse, Problem } from "./http.ts";

const MAX_COLLECTIONS = 30;
const MAX_ITEMS = 200;
const uuid = z.uuid();
const writes = limit(60, 10, "That is a lot at once. Try again in ten minutes.");

interface Collection {
  id: string;
  name: string;
  shared: boolean;
  trend_ids: number[];
}

export const me = Router();

/** Everything this browser has saved. */
me.get("/", async (req, res) => {
  const visitor = visitorId(req);
  if (!visitor) return void res.json({ watchlist: [], collections: [] });
  const [saved, collections] = await Promise.all([
    query<TrendRow & { saved_status: string; saved_at: Date }>(
      `SELECT x.*, s.saved_status, s.created_at AS saved_at FROM (${TREND_SELECT}) x
       JOIN saves s ON s.trend_id = x.id AND s.visitor_id = $1::uuid
       WHERE x.moderation = 'approved' ORDER BY s.created_at DESC LIMIT 300`,
      [visitor],
    ),
    query<Collection>(
      `SELECT c.id, c.name, c.shared, ARRAY(SELECT i.trend_id FROM collection_items i JOIN trends t ON t.id = i.trend_id
         WHERE i.collection_id = c.id AND t.moderation = 'approved' ORDER BY i.added_at DESC) AS trend_ids
       FROM collections c WHERE c.visitor_id = $1 ORDER BY c.created_at DESC`,
      [visitor],
    ),
  ]);
  res.json({
    watchlist: saved.rows.map((row) => ({ ...toTrend(row), saved_status: row.saved_status, saved_at: row.saved_at })),
    collections: collections.rows,
  });
});

export const collections = Router();

const keyOf = (req: Request) => {
  const id = uuid.safeParse(req.params.id);
  if (!id.success) throw new Problem(404, "We could not find that collection.");
  return id.data;
};

async function owned(req: Request) {
  const id = keyOf(req);
  const { rowCount } = await query("SELECT 1 FROM collections WHERE id = $1 AND visitor_id = $2::uuid", [id, visitorId(req)]);
  if (!rowCount) throw new Problem(404, "We could not find that collection.");
  return id;
}

collections.post("/", writes, async (req, res) => {
  const { name } = parse(z.object({ name: line("Name", 1, 60) }), req.body);
  const visitor = ensureVisitor(req, res);
  const { rows } = await query<Collection>(
    `INSERT INTO collections (visitor_id, name) SELECT $1, $2
     WHERE (SELECT COUNT(*) FROM collections WHERE visitor_id = $1) < $3
     RETURNING id, name, shared, '{}'::int[] AS trend_ids`,
    [visitor, name, MAX_COLLECTIONS],
  );
  if (!rows[0]) throw new Problem(400, `You can have up to ${MAX_COLLECTIONS} collections.`);
  res.status(201).json({ collection: rows[0] });
});

collections.get("/:id", async (req, res) => {
  const id = keyOf(req);
  const visitor = visitorId(req);
  const { rows } = await query<{ name: string; shared: boolean; mine: boolean | null }>(
    "SELECT name, shared, visitor_id = $2::uuid AS mine FROM collections WHERE id = $1", [id, visitor],
  );
  const found = rows[0];
  if (!found || !(found.shared || found.mine)) throw new Problem(404, "We could not find that collection. It may be private.");
  const trends = await query<TrendRow>(
    `SELECT x.* FROM (${TREND_SELECT}) x JOIN collection_items i ON i.trend_id = x.id
     WHERE i.collection_id = $2 AND x.moderation = 'approved' ORDER BY i.added_at DESC`,
    [visitor, id],
  );
  res.json({ collection: { id, name: found.name, shared: found.shared, mine: Boolean(found.mine) }, trends: trends.rows.map(toTrend) });
});

collections.patch("/:id", writes, async (req, res) => {
  const input = parse(z.object({ name: line("Name", 1, 60).optional(), shared: z.boolean().optional() }), req.body);
  const id = await owned(req);
  await query("UPDATE collections SET name = COALESCE($2, name), shared = COALESCE($3, shared) WHERE id = $1", [id, input.name ?? null, input.shared ?? null]);
  res.json({ ok: true });
});

collections.delete("/:id", writes, async (req, res) => {
  await query("DELETE FROM collections WHERE id = $1", [await owned(req)]);
  res.json({ ok: true });
});

collections.put("/:id/trends/:trend", writes, async (req, res) => {
  const id = await owned(req);
  const { rowCount } = await query(
    `INSERT INTO collection_items (collection_id, trend_id)
     SELECT $1, t.id FROM trends t WHERE t.id = $2 AND t.moderation = 'approved'
       AND (SELECT COUNT(*) FROM collection_items WHERE collection_id = $1) < $3
     ON CONFLICT (collection_id, trend_id) DO UPDATE SET added_at = collection_items.added_at`,
    [id, idOf(req.params.trend), MAX_ITEMS],
  );
  if (!rowCount) throw new Problem(400, `That trend is gone, or the collection already has ${MAX_ITEMS}.`);
  res.json({ ok: true });
});

collections.delete("/:id/trends/:trend", writes, async (req, res) => {
  await query("DELETE FROM collection_items WHERE collection_id = $1 AND trend_id = $2", [await owned(req), idOf(req.params.trend)]);
  res.json({ ok: true });
});
