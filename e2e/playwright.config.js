import { defineConfig, devices } from "@playwright/test";

const database = process.env.E2E_DATABASE_URL ?? "postgres://vt:vt@127.0.0.1:5432/validtrend_e2e";

// Runs the real server with the built frontend, a real database and demo data.
export default defineConfig({
  workers: 2,
  forbidOnly: Boolean(process.env.CI),
  use: { baseURL: "http://localhost:5099", trace: "retain-on-failure" },
  projects: [
    { name: "phone", use: { ...devices["Pixel 7"] } },
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
  ],
  webServer: {
    command: "npm run seed:demo && npm start",
    cwd: "../validtrend-backend",
    url: "http://localhost:5099/healthz",
    env: {
      DATABASE_URL: database, PORT: "5099", PUBLIC_URL: "http://localhost:5099", ADMIN_PASSWORD: "e2e-password",
      RUN_JOBS: "false", RATE_LIMIT_SCALE: "1000", SMTP_URL: "", MAIL_FROM: "", YOUTUBE_API_KEY: "",
    },
  },
});
