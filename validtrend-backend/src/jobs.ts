import cron from "node-cron";
import { features } from "./config.ts";
import { query, withLock } from "./db.ts";
import { sendDigest } from "./lib/mail.ts";
import { isOn, runImport, type ImportSource } from "./sources/run.ts";
import { expireYouTube } from "./sources/youtube.ts";
import { rescore } from "./trends.ts";

const attempt = (name: string, work: () => Promise<unknown>) => () =>
  work().then(() => {}, (error) => console.error(`${name} failed:`, error instanceof Error ? error.message : error));

const rows = async (sql: string, values: unknown[]) => (await query(sql, values)).rowCount ?? 0;

export const runDigest = () => withLock("digest", sendDigest);

export function startJobs() {
  const at = (when: string, name: string, work: () => Promise<unknown>) => cron.schedule(when, attempt(name, work), { timezone: "UTC" });
  at("7 * * * *", "Hourly scoring", () => rescore());
  at("40 3 * * *", "YouTube clean-up", expireYouTube);
  if (isOn("wikipedia")) at("20 5,13 * * *", "Wikipedia import", () => runImport("wikipedia"));
  if (isOn("youtube")) at("50 */6 * * *", "YouTube import", () => runImport("youtube"));
  if (features.email) at("0 9 * * 5", "Weekly digest", runDigest);

  // A new install, or one that slept through its schedule, should not wait for the next run.
  for (const source of ["wikipedia", "youtube"] satisfies ImportSource[]) {
    if (!isOn(source)) continue;
    void attempt(`First ${source} import`, async () => {
      if (!(await rows("SELECT 1 FROM source_runs WHERE source = $1 AND ok AND finished_at > NOW() - INTERVAL '20 hours'", [source]))) {
        await runImport(source);
      }
    })();
  }
}
