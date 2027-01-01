import { randomBytes } from "node:crypto";
import dotenv from "dotenv";

// Tests bring their own settings, so a local .env must not change their results.
if (process.env.NODE_ENV !== "test") dotenv.config({ quiet: true });

const env = process.env;
const production = env.NODE_ENV === "production";
const list = (value: string | undefined, fallback = "") =>
  (value ?? fallback).split(",").map((item) => item.trim()).filter(Boolean);

if (production && (env.SESSION_SECRET ?? "").length < 32) {
  throw new Error("SESSION_SECRET must be set to at least 32 characters in production. Try: openssl rand -hex 32");
}

const port = Number(env.PORT || 5000);

export const config = {
  production,
  port,
  publicUrl: (env.PUBLIC_URL || `http://localhost:${port}`).replace(/\/+$/, ""),
  allowedOrigins: list(env.ALLOWED_ORIGINS),
  trustProxy: Number(env.TRUST_PROXY || 0),
  sessionSecret: env.SESSION_SECRET || randomBytes(32).toString("hex"),
  adminPassword: env.ADMIN_PASSWORD || "",
  db: env.DATABASE_URL
    ? { connectionString: env.DATABASE_URL }
    : {
        user: env.DB_USER,
        host: env.DB_HOST,
        database: env.DB_NAME,
        password: env.DB_PASSWORD,
        port: Number(env.DB_PORT || 5432),
      },
  dbSsl: env.DB_SSL === "true",
  autoMigrate: env.AUTO_MIGRATE !== "false",
  runJobs: env.RUN_JOBS !== "false",
  wikipedia: {
    enabled: env.WIKIPEDIA_IMPORT !== "false",
    countries: list(env.WIKIPEDIA_COUNTRIES, "US,GB,NG,IN,CA,AU,ZA"),
  },
  youtube: {
    apiKey: env.YOUTUBE_API_KEY || "",
    countries: list(env.YOUTUBE_COUNTRIES, "US,GB,NG,IN"),
  },
  smtpUrl: env.SMTP_URL || "",
  mailFrom: env.MAIL_FROM || "",
  rateLimitScale: Number(env.RATE_LIMIT_SCALE || 1),
  logErrors: env.LOG_ERRORS !== "false",
};

export const features = {
  /** Nothing from visitors is accepted unless somebody can moderate it. */
  get submissions() {
    return Boolean(config.adminPassword);
  },
  get email() {
    return Boolean(config.smtpUrl && config.mailFrom);
  },
  get youtube() {
    return Boolean(config.youtube.apiKey);
  },
};
