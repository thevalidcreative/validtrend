import { config, features } from "./config.ts";
import { migrate, pool, query } from "./db.ts";
import { runDigest } from "./jobs.ts";
import { seedDemo } from "./demo.ts";
import { isOn, runImport, type ImportSource } from "./sources/run.ts";

const [command, option] = process.argv.slice(2);

const commands: Record<string, () => Promise<void>> = {
  async migrate() {
    await migrate(console.log);
    console.log("The database is up to date.");
  },
  async import() {
    for (const source of (option ? [option] : ["wikipedia", "youtube"]) as ImportSource[]) {
      if (!isOn(source)) {
        console.log(`${source}: switched off`);
        continue;
      }
      const result = await runImport(source);
      console.log(`${source}: ${result.ok ? `${result.items} items` : `failed, ${result.message}`}`);
      if (!result.ok) process.exitCode = 1;
    }
  },
  async digest() {
    if (!features.email) throw new Error("Set SMTP_URL and MAIL_FROM first.");
    console.log(await runDigest());
  },
  async "seed-demo"() {
    if (option === "--remove") {
      const { rowCount } = await query("DELETE FROM trends WHERE is_demo");
      console.log(`Removed ${rowCount} demo trends.`);
      return;
    }
    if (config.production) throw new Error("Demo data is not allowed in production.");
    await migrate();
    console.log(`Added ${await seedDemo()} demo trends, each marked as demo data.`);
  },
};

try {
  const run = commands[command ?? ""];
  if (!run) throw new Error(`Use one of: ${Object.keys(commands).join(", ")}`);
  await run();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
