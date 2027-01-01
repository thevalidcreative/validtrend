import { config, features } from "../config.ts";
import { query, withLock } from "../db.ts";
import { rescore } from "../trends.ts";
import { importWikipedia } from "./wikipedia.ts";
import { importYouTube } from "./youtube.ts";

export type ImportSource = "wikipedia" | "youtube";
export const isOn = (source: ImportSource) => (source === "wikipedia" ? config.wikipedia.enabled : features.youtube);

/** Runs one importer, records what happened, and never throws. */
export async function runImport(source: ImportSource) {
  if (!isOn(source)) return { ok: false, items: 0, message: "This source is switched off." };
  const result = await withLock(`import-${source}`, async () => {
    try {
      const items = source === "wikipedia" ? await importWikipedia() : await importYouTube();
      await rescore();
      return { ok: true, items, message: null as string | null };
    } catch (error) {
      console.error(`${source} import failed:`, error instanceof Error ? error.message : error);
      return { ok: false, items: 0, message: error instanceof Error ? error.message.slice(0, 300) : "Unknown error" };
    }
  });
  if (!result) return { ok: false, items: 0, message: "An import is already running." };
  await query("INSERT INTO source_runs (source, ok, items, message) VALUES ($1, $2, $3, $4)", [
    source, result.ok, result.items, result.message,
  ]);
  return result;
}

export async function sourceStatus() {
  const { rows } = await query<{ source: string; last_success: Date | null }>(
    "SELECT source, MAX(finished_at) FILTER (WHERE ok) AS last_success FROM source_runs GROUP BY source",
  );
  const last = (source: string) => rows.find((row) => row.source === source)?.last_success ?? null;
  return {
    wikipedia: { on: isOn("wikipedia"), last_success: last("wikipedia") },
    youtube: { on: isOn("youtube"), last_success: last("youtube") },
  };
}
