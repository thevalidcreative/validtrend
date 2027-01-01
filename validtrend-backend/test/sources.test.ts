import { afterAll, afterEach, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { config } from "../src/config.ts";
import { migrate, pool, query } from "../src/db.ts";
import { runImport } from "../src/sources/run.ts";
import { browser, reset } from "./helpers.ts";

beforeAll(() => migrate());
beforeEach(reset);
afterEach(() => vi.unstubAllGlobals());
afterAll(() => pool.end());

const day = (back: number) => new Date(Date.now() - back * 86_400_000).toISOString().slice(0, 10).replaceAll("-", "");
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

/** Answers like the Wikimedia API, from the response shape in its documentation. */
function fakeWikimedia(series: Record<string, number[]>, seen: string[] = []) {
  vi.stubGlobal("fetch", async (input: string, init: RequestInit) => {
    seen.push(input);
    expect((init.headers as Record<string, string>)["user-agent"]).toMatch(/^ValidTrend\//);
    const url = new URL(input);
    if (url.pathname.includes("/top-per-country/")) {
      if (url.pathname.endsWith(day(1).replace(/(\d{4})(\d\d)(\d\d)/, "$1/$2/$3"))) return reply({ title: "Not found" }, 404);
      const articles = ["Main_Page", ...Object.keys(series)].map((article, i) => ({ article, project: "en.wikipedia", views_ceil: 9000, rank: i + 1 }));
      return reply({ items: [{ country: "US", access: "all-access", articles: [...articles, { article: "Otra", project: "es.wikipedia", views_ceil: 1, rank: 99 }] }] });
    }
    const article = decodeURIComponent(url.pathname.split("/user/")[1]!.split("/")[0]!);
    const values = series[article]!;
    return reply({ items: values.map((views, i) => ({ project: "en.wikipedia", article, timestamp: `${day(values.length + 1 - i)}00`, views })) });
  });
}

test("Wikipedia: only sudden interest joins the board, with its source", async () => {
  const seen: string[] = [];
  fakeWikimedia({ "Comet_A/B?": [2000, 2100, 2000, 60000], Always_busy: [90000, 91000, 90500, 90000] }, seen);
  expect(await runImport("wikipedia")).toMatchObject({ ok: true, items: 1 });
  expect(seen.some((url) => url.includes("Comet_A%2FB%3F"))).toBe(true);
  expect(seen.some((url) => url.includes("Main_Page") || url.includes("Otra"))).toBe(false);

  const { body } = await browser().get("/api/trends").expect(200);
  expect(body.trends).toMatchObject([{
    title: "Comet A/B?", status: "rising", url: "https://en.wikipedia.org/wiki/Comet_A%2FB%3F",
    countries: config.wikipedia.countries, source: { id: "wikipedia", licence: "CC0 1.0", rank: 2 },
  }]);
  expect(body.trends[0].score).toBeGreaterThan(50);
  const page = await browser().get(`/api/trends/${body.trends[0].id}`).expect(200);
  expect(page.body.history.points.map((point: { value: number }) => point.value)).toEqual([2000, 2100, 2000, 60000]);
  expect((await browser().get("/api/meta")).body.sources.wikipedia.last_success).toBeTruthy();
});

test("Wikipedia: a trend is followed after it drops out of the top list, and stays hidden if hidden", async () => {
  fakeWikimedia({ Comet: [2000, 2000, 60000], Other: [2000, 2000, 50000] });
  await runImport("wikipedia");
  await query("UPDATE trends SET moderation = 'hidden' WHERE title = 'Other'");
  fakeWikimedia({ Comet: [2000, 2000, 60000, 9000], Other: [2000, 2000, 50000, 52000] });
  await runImport("wikipedia");
  const { body } = await browser().get("/api/trends");
  expect(body.trends).toMatchObject([{ title: "Comet", status: "fading" }]);
});

test("a failing source is recorded and changes nothing", async () => {
  fakeWikimedia({ Comet: [2000, 2000, 60000] });
  await runImport("wikipedia");
  vi.stubGlobal("fetch", async () => reply({}, 500));
  const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
  expect(await runImport("wikipedia")).toMatchObject({ ok: false, message: "wikimedia.org answered with status 500" });
  vi.stubGlobal("fetch", async () => reply({ surprise: true }));
  expect(await runImport("wikipedia")).toMatchObject({ ok: false });
  quiet.mockRestore();
  expect((await browser().get("/api/trends")).body.total).toBe(1);
});

test("YouTube: copies the chart without statistics, and old rows expire", async () => {
  expect(await runImport("youtube")).toMatchObject({ ok: false, message: "This source is switched off." });
  config.youtube.apiKey = "secret-key";
  try {
    vi.stubGlobal("fetch", async (input: string) => {
      expect(new URL(input).searchParams.get("part")).toBe("snippet");
      return reply({ items: [{ id: "abcdefghijk", snippet: { title: "New single", channelTitle: "Band", categoryId: "10" } }] });
    });
    await query("INSERT INTO trends (type, title, source, external_id, platform, updated_at) VALUES ('video', 'Stale', 'youtube', 'old', 'youtube', NOW() - INTERVAL '8 days')");
    expect(await runImport("youtube")).toMatchObject({ ok: true, items: 1 });
    const { body } = await browser().get("/api/trends");
    expect(body.trends).toMatchObject([{ title: "New single", niche: "music", score: null, source: { id: "youtube", rank: 1 } }]);

    vi.stubGlobal("fetch", async () => reply({}, 403));
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    const failed = await runImport("youtube");
    quiet.mockRestore();
    expect(failed.message).not.toContain("secret-key");
  } finally {
    config.youtube.apiKey = "";
  }
});
