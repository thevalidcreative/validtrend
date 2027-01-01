import { createApp } from "./app.ts";
import { config, features } from "./config.ts";
import { migrate, pool } from "./db.ts";
import { startJobs } from "./jobs.ts";

if (config.autoMigrate) await migrate(console.log);

const server = createApp().listen(config.port, (error) => {
  if (error) throw error;
  console.log(`ValidTrend is listening on port ${config.port}`);
  if (!features.submissions) console.log("ADMIN_PASSWORD is not set, so submissions and comments are closed.");
  if (!features.email) console.log("SMTP_URL and MAIL_FROM are not set, so the email digest is off.");
});
if (config.runJobs) startJobs();

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => {
    server.close(() => pool.end().finally(() => process.exit(0)));
    setTimeout(() => process.exit(0), 5000).unref();
  });
}
