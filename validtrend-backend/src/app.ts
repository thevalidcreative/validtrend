import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import helmet from "helmet";
import { config, features } from "./config.ts";
import { query } from "./db.ts";
import { rss } from "./lib/feed.ts";
import { escape } from "./lib/text.ts";
import { admin } from "./routes/admin.ts";
import { digest } from "./routes/digest.ts";
import { idOf, limit, parse, Problem, sameOrigin } from "./routes/http.ts";
import { collections, me } from "./routes/lists.ts";
import { comments, listSchema, trends } from "./routes/trends.ts";
import { sourceStatus } from "./sources/run.ts";
import { getTrend, history, listTrends, type Trend } from "./trends.ts";

const https = config.publicUrl.startsWith("https:");
const defaultSite = fileURLToPath(new URL("../../validtrend-frontend/dist/", import.meta.url));

export function createApp(siteFolder = defaultSite) {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", config.trustProxy);
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"], scriptSrc: ["'self'"], styleSrc: ["'self'"], fontSrc: ["'self'"], imgSrc: ["'self'", "data:"],
        frameAncestors: ["'none'"], upgradeInsecureRequests: https ? [] : null,
      },
    },
    // Only this host: other sites on the same domain are not ours to change.
    strictTransportSecurity: https ? { includeSubDomains: false } : false,
  }));

  app.get("/healthz", async (_req, res) => {
    await query("SELECT 1");
    res.json({ ok: true });
  });

  // Public, read-only, for other people's sites and tools. No cookies involved.
  const open = [cors({ origin: "*", methods: ["GET"] }), limit(60, 1, "The limit is 60 requests a minute.")];
  const publicTrend = (trend: Trend) => ({
    id: trend.id, url: config.publicUrl + trend.path, type: trend.type, title: trend.title, description: trend.description,
    link: trend.url, tags: trend.tags, platform: trend.platform, niche: trend.niche, countries: trend.countries,
    status: trend.status, score: trend.score, score_parts: trend.score_parts,
    votes: { up: trend.votes.up, down: trend.votes.down }, source: trend.source,
    spotted_at: trend.spotted_at, updated_at: trend.updated_at,
  });
  app.get("/api/v1/trends", ...open, async (req, res) => {
    const result = await listTrends({ ...parse(listSchema, req.query), redistributable: true });
    res.json({ data: result.trends.map(publicTrend), total: result.total, page: result.page, limit: result.limit });
  });
  app.get("/api/v1/trends/:id", ...open, async (req, res) => {
    const trend = await getTrend(idOf(req.params.id));
    if (!trend || trend.is_demo || trend.source.id === "youtube") throw new Problem(404, "We could not find that trend.");
    res.json({ data: { ...publicTrend(trend), history: await history(trend) } });
  });
  app.get("/feed.xml", ...open, async (req, res) => {
    const filters = parse(listSchema, req.query);
    const { trends: items } = await listTrends({ sort: "newest", ...filters, limit: 30, redistributable: true });
    const search = new URLSearchParams(Object.entries(filters).flatMap(([key, value]) => (value === undefined ? [] : [[key, String(value)] as [string, string]]))).toString();
    res.type("application/rss+xml").set("Cache-Control", "public, max-age=600").send(rss(items, search ? `?${search}` : ""));
  });

  const api = express.Router();
  api.use(cors({ origin: config.allowedOrigins, credentials: true }));
  api.use(limit(600, 5, "Too many requests. Wait a few minutes."));
  api.use(sameOrigin, express.json({ limit: "16kb" }));
  api.use((_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });
  api.get("/meta", async (_req, res) => {
    const demo = await query<{ demo: boolean }>("SELECT EXISTS (SELECT 1 FROM trends WHERE is_demo AND moderation = 'approved') AS demo");
    res.json({
      features: { submissions: features.submissions, email: features.email, youtube: features.youtube },
      sources: await sourceStatus(),
      has_demo: demo.rows[0]!.demo,
    });
  });
  api.use("/trends", trends);
  api.use("/comments", comments);
  api.use("/me", me);
  api.use("/collections", collections);
  api.use("/admin", admin);
  api.use("/", digest);
  api.use((_req, _res, next) => next(new Problem(404, "There is nothing at this address.")));
  app.use("/api", api);

  const indexFile = `${siteFolder}/index.html`;
  if (existsSync(indexFile)) {
    const html = readFileSync(indexFile, "utf8");
    app.use(express.static(siteFolder, {
      index: false,
      setHeaders: (res, path) => {
        if (path.includes("/assets/")) res.set("Cache-Control", "public, max-age=31536000, immutable");
      },
    }));
    // Pages name their script files, which change with every release, so browsers must check for a new page.
    app.use((_req, res, next) => {
      res.set("Cache-Control", "no-cache");
      next();
    });
    // Link previews do not run JavaScript, so trend pages get their title and card here.
    app.get("/t/:id", async (req, res) => {
      const id = /^\d{1,9}(?=-|$)/.exec(req.params.id)?.[0];
      const trend = id ? await getTrend(Number(id)) : null;
      if (!trend) return void res.status(404).type("html").send(html);
      res.type("html").send(withMeta(html, trend));
    });
    app.get("/{*path}", (req, res, next) => {
      if (/\.\w+$/.test(req.path)) return next();
      res.type("html").send(html);
    });
  }
  app.use((_req, _res, next) => next(new Problem(404, "There is nothing at this address.")));

  app.use((error: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) return next(error);
    if (error instanceof Problem) return void res.status(error.status).json({ error: error.message, ...error.extra });
    const status = (error as { status?: number })?.status;
    if (status && status >= 400 && status < 500) {
      return void res.status(status).json({ error: status === 413 ? "That is too much text." : "We could not read that request." });
    }
    if (config.logErrors) console.error(error);
    res.status(500).json({ error: "Something went wrong on our side. Try again." });
  });
  return app;
}

function withMeta(html: string, trend: Trend) {
  const title = escape(`${trend.title} · ValidTrend`);
  const text = escape(trend.description ?? `See whether it is rising or fading, and where the data comes from (${trend.source.name}).`);
  const page = escape(config.publicUrl + trend.path);
  const tags = [
    `<meta property="og:title" content="${title}">`, `<meta property="og:description" content="${text}">`,
    `<meta property="og:url" content="${page}">`, `<link rel="canonical" href="${page}">`,
    `<meta property="og:image" content="${escape(`${config.publicUrl}/api/trends/${trend.id}/card.png`)}">`,
    `<meta property="og:image:width" content="1200">`, `<meta property="og:image:height" content="630">`,
    `<meta name="twitter:card" content="summary_large_image">`,
  ].join("\n    ");
  // Functions as replacements, because a title may contain "$&".
  return html
    .replace(/<title>[^<]*<\/title>/, () => `<title>${title}</title>`)
    .replace(/<meta name="description"[^>]*>/, () => `<meta name="description" content="${text}">`)
    .replace("</head>", () => `  ${tags}\n  </head>`);
}
