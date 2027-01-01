import { afterAll, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { config } from "../src/config.ts";
import { migrate, pool, query } from "../src/db.ts";
import { seedDemo } from "../src/demo.ts";
import { rescore } from "../src/trends.ts";
import { addTrend, adminBrowser, browser, reset, submission } from "./helpers.ts";

beforeAll(async () => {
  await migrate();
});
afterAll(() => pool.end());

describe("upgrading a version 1 database", () => {
  test("keeps the data, hides unsafe rows and runs only once", async () => {
    await migrate();
    const { rows } = await query("SELECT title, moderation, spotted_at FROM trends ORDER BY id");
    expect(rows.map((row) => [row.title, row.moderation])).toEqual([["Old good trend", "approved"], ["Old script link", "pending"]]);
    expect(rows[0]!.spotted_at.getFullYear()).toBe(2025);
    const people = await query("SELECT confirmed_at FROM subscribers");
    expect(people.rows).toEqual([{ confirmed_at: null }]);
    const list = await browser().get("/api/trends?type=video").expect(200);
    expect(list.body.trends).toHaveLength(1);
  });
});

describe("with an empty board", () => {
  beforeEach(reset);

  test("a submission waits for review, then appears", async () => {
    const visitor = browser();
    await visitor.post("/api/trends").send(submission).expect(201, { pending: true });
    expect((await visitor.get("/api/trends")).body.total).toBe(0);

    const admin = await adminBrowser();
    const [pending] = (await admin.get("/api/admin/overview").expect(200)).body.pending;
    expect(pending).toMatchObject({ url: "https://www.tiktok.com/music/beat-123", tags: ["cooking", "beat"], commercial_use: "yes" });
    await visitor.get(`/api/trends/${pending.id}`).expect(404);
    await admin.post(`/api/admin/trends/${pending.id}`).send({ action: "approve", title: "Pan hits" }).expect(200);

    const { body } = await visitor.get(`/api/trends/${pending.id}-pan-hits`).expect(200);
    expect(body.trend).toMatchObject({ title: "Pan hits", status: "new", score: null, source: { id: "community" }, is_demo: false });
    const again = await visitor.post("/api/trends").send({ ...submission, url: "https://m.tiktok.com/music/beat-123" }).expect(409);
    expect(again.body.path).toBe(`/t/${pending.id}-pan-hits`);
  });

  test.each([
    ["an unknown type", { type: "banana" }],
    ["a script link", { url: "javascript:alert(1)" }],
    ["a link to another site", { url: "https://example.com/music/1" }],
    ["no link for a sound", { url: "" }],
    ["a short title", { title: "abc" }],
    ["a link in the text", { description: "Cheap followers at spam.shop today" }],
    ["six tags", { tags: ["a", "b", "c", "d", "e", "f"] }],
    ["tags as text", { tags: "funny" }],
    ["an unknown country", { countries: ["ZZ"] }],
  ])("rejects %s", async (_name, change) => {
    const { body } = await browser().post("/api/trends").send({ ...submission, ...change }).expect(400);
    expect(body.error).toEqual(expect.any(String));
    expect((await query("SELECT 1 FROM trends")).rowCount).toBe(0);
  });

  test("bots that fill the hidden box are ignored", async () => {
    await browser().post("/api/trends").send({ ...submission, website: "x" }).expect(201);
    expect((await query("SELECT 1 FROM trends")).rowCount).toBe(0);
  });

  test("bad requests get a clear answer without internal details", async () => {
    for (const request of [
      browser().post("/api/trends").type("json").send("{oops"),
      browser().post("/api/subscribe"),
      browser().get("/api/trends?page=-1"),
      browser().get("/api/trends?type=%27%3B%20DROP%20TABLE%20trends"),
    ]) {
      const response = await request;
      expect(response.status).toBe(400);
      expect(response.text).not.toMatch(/node_modules|\n\s+at |\.ts:/);
    }
    await browser().get("/api/nothing").expect(404);
    await browser().get("/api/trends/abc").expect(404);
    await browser().get("/api/trends/99999999999999").expect(404);
  });

  test("voting counts once per person, can change, and updates the score", async () => {
    const id = await addTrend({ spotted_at: new Date(Date.now() - 3 * 86_400_000) });
    const voter = browser();
    await voter.put(`/api/trends/${id}/vote`).send({ value: 1 }).expect(200);
    const twice = await voter.put(`/api/trends/${id}/vote`).send({ value: 1 }).expect(200);
    expect(twice.body.trend.votes).toEqual({ up: 1, down: 0, mine: 1 });
    const changed = await voter.put(`/api/trends/${id}/vote`).send({ value: -1 }).expect(200);
    expect(changed.body.trend.votes).toEqual({ up: 0, down: 1, mine: -1 });
    await voter.put(`/api/trends/${id}/vote`).send({ value: 5 }).expect(400);

    for (let i = 0; i < 4; i++) await browser().put(`/api/trends/${id}/vote`).send({ value: 1 }).expect(200);
    const last = await voter.put(`/api/trends/${id}/vote`).send({ value: 1 }).expect(200);
    expect(last.body.trend).toMatchObject({ status: "rising", votes: { up: 5 } });
    expect(last.body.trend.score).toBeGreaterThan(30);
    // Everyone here shares one address, and a network gets five votes.
    await browser().put(`/api/trends/${id}/vote`).send({ value: 1 }).expect(429);
    const cleared = await voter.put(`/api/trends/${id}/vote`).send({ value: 0 }).expect(200);
    expect(cleared.body.trend.votes).toEqual({ up: 4, down: 0, mine: null });
  });

  test("a forged identity cookie is refused", async () => {
    const owner = browser();
    const id = await addTrend();
    const response = await owner.put(`/api/trends/${id}/save`).send({ saved: true }).expect(200);
    const cookie = response.headers["set-cookie"]![0]!;
    expect(cookie).toMatch(/HttpOnly/);
    const visitor = cookie.match(/vt_id=([\w-]+)~/)![1];
    const forged = await browser().get("/api/me").set("Cookie", `vt_id=${visitor}~forged`).expect(200);
    expect(forged.body.watchlist).toEqual([]);
    expect((await owner.get("/api/me")).body.watchlist).toHaveLength(1);
  });

  test("browsing sets no cookie", async () => {
    const response = await browser().get("/api/trends").expect(200);
    expect(response.headers["set-cookie"]).toBeUndefined();
  });

  test("other websites cannot act for a visitor", async () => {
    const id = await addTrend();
    await browser().put(`/api/trends/${id}/vote`).set("Origin", "https://evil.test").send({ value: 1 }).expect(403);
    await browser().put(`/api/trends/${id}/vote`).set("Origin", config.publicUrl).send({ value: 1 }).expect(200);
  });

  test("comments can be posted, deleted by their author, reported and hidden", async () => {
    const id = await addTrend();
    const author = browser();
    const { body } = await author.post(`/api/trends/${id}/comments`).send({ body: "Works well <b>for cooking</b>", name: "Ada" }).expect(201);
    await author.post(`/api/trends/${id}/comments`).send({ body: "Works well <b>for cooking</b>" }).expect(409);
    await author.post(`/api/trends/${id}/comments`).send({ body: "see www.spam.test" }).expect(400);

    const other = browser();
    const seen = (await other.get(`/api/trends/${id}`)).body.comments;
    expect(seen).toMatchObject([{ name: "Ada", mine: null }]);
    await other.delete(`/api/comments/${body.comment.id}`).expect(404);
    // One network reporting many times is not enough to hide it.
    for (let i = 0; i < 4; i++) await browser().post(`/api/comments/${body.comment.id}/report`).send({ reason: "It is spam" }).expect(201);
    expect((await other.get(`/api/trends/${id}`)).body.comments).toHaveLength(1);
    await query("UPDATE reports SET ip_hash = id::text");
    await browser().post(`/api/comments/${body.comment.id}/report`).send({ reason: "It is spam" }).expect(201);
    expect((await other.get(`/api/trends/${id}`)).body.comments).toHaveLength(0);

    const admin = await adminBrowser();
    expect((await admin.get("/api/admin/overview")).body.reported_comments[0]).toMatchObject({ hidden: true, reports: 5 });
    await admin.post(`/api/admin/comments/${body.comment.id}`).send({ action: "keep" }).expect(200);
    expect((await other.get(`/api/trends/${id}`)).body.comments).toHaveLength(1);
    await author.delete(`/api/comments/${body.comment.id}`).expect(200);
  });

  test("search and filters find the right trends", async () => {
    await addTrend({ title: "Kitchen clatter", niche: "food", type: "sound", countries: ["NG"], tags: ["cooking"] });
    await addTrend({ title: "Desk tour", niche: "tech", platform: "youtube", countries: ["US"], spotted_at: new Date("2026-01-01") });
    await addTrend({ title: "Hidden thing", moderation: "hidden" });
    const titles = async (search: string) =>
      (await browser().get(`/api/trends?${search}`).expect(200)).body.trends.map((trend: { title: string }) => trend.title);
    expect(await titles("q=kitch")).toEqual(["Kitchen clatter"]);
    expect(await titles("q=cooking")).toEqual(["Kitchen clatter"]);
    expect(await titles("q=clatter%20desk")).toEqual([]);
    expect(await titles("q=%27)%20%7C%20%26%20!")).toEqual([]);
    expect(await titles("niche=tech")).toEqual(["Desk tour"]);
    expect(await titles("platform=youtube&country=US")).toEqual(["Desk tour"]);
    expect(await titles("country=ng")).toEqual(["Kitchen clatter"]);
    expect(await titles("days=7")).toEqual(["Kitchen clatter"]);
    expect(await titles("sort=newest&limit=1&page=2")).toEqual(["Desk tour"]);
    expect(await titles("q=hidden")).toEqual([]);
  });

  test("the watchlist remembers the status at the time of saving", async () => {
    const id = await addTrend({ trend_status: "rising" });
    const visitor = browser();
    await visitor.put(`/api/trends/${id}/save`).send({ saved: true }).expect(200);
    await query("UPDATE trends SET trend_status = 'fading' WHERE id = $1", [id]);
    expect((await visitor.get("/api/me")).body.watchlist).toMatchObject([{ id, saved_status: "rising", status: "fading", saved: true }]);
    await visitor.put(`/api/trends/${id}/save`).send({ saved: false }).expect(200);
    expect((await visitor.get("/api/me")).body.watchlist).toEqual([]);
  });

  test("collections are private until shared, and only the owner can change them", async () => {
    const trend = await addTrend();
    const owner = browser();
    const other = browser();
    const { id } = (await owner.post("/api/collections").send({ name: "March ideas" }).expect(201)).body.collection;
    await owner.put(`/api/collections/${id}/trends/${trend}`).expect(200);
    await owner.put(`/api/collections/${id}/trends/${trend}`).expect(200);
    await other.get(`/api/collections/${id}`).expect(404);
    await other.patch(`/api/collections/${id}`).send({ shared: true }).expect(404);
    await other.delete(`/api/collections/${id}`).expect(404);
    await owner.patch(`/api/collections/${id}`).send({ shared: true }).expect(200);
    const shared = await other.get(`/api/collections/${id}`).expect(200);
    expect(shared.body).toMatchObject({ collection: { name: "March ideas", mine: false }, trends: [{ id: trend }] });
    await owner.delete(`/api/collections/${id}/trends/${trend}`).expect(200);
    await owner.delete(`/api/collections/${id}`).expect(200);
    await other.get("/api/collections/not-an-id").expect(404);
  });

  test("the admin area needs the password", async () => {
    const visitor = browser();
    await visitor.get("/api/admin/overview").expect(401);
    await visitor.post("/api/admin/trends/1").send({ action: "approve" }).expect(401);
    await visitor.post("/api/admin/session").send({ password: "wrong" }).expect(401);
    await visitor.get("/api/admin/overview").set("Cookie", "vt_admin=9999999999999.ab~forged").expect(401);
    const admin = await adminBrowser();
    await admin.get("/api/admin/overview").expect(200);
    await admin.delete("/api/admin/session").expect(200);
    await admin.get("/api/admin/overview").expect(401);
  });

  test("submissions and comments close when nobody can moderate", async () => {
    const id = await addTrend();
    const password = config.adminPassword;
    config.adminPassword = "";
    try {
      await browser().post("/api/trends").send(submission).expect(503);
      await browser().post(`/api/trends/${id}/comments`).send({ body: "Hello there" }).expect(503);
      await browser().post("/api/admin/session").send({ password: "" }).expect(503);
      expect((await browser().get("/api/meta")).body.features.submissions).toBe(false);
    } finally {
      config.adminPassword = password;
    }
  });

  test("demo and YouTube rows never reach RSS or the public API", async () => {
    await addTrend({ title: "Real <one> & only" });
    const video = await addTrend({ title: "Chart video", type: "video", source: "youtube", external_id: "abc", platform: "youtube" });
    await seedDemo();
    const api = await browser().get("/api/v1/trends").expect(200);
    expect(api.headers["access-control-allow-origin"]).toBe("*");
    expect(api.body.data.map((trend: { title: string }) => trend.title)).toEqual(["Real <one> & only"]);
    await browser().get(`/api/v1/trends/${video}`).expect(404);
    const feed = await browser().get("/feed.xml?type=topic").expect(200);
    expect(feed.text).toContain("Real &lt;one&gt; &amp; only");
    expect(feed.text.match(/<item>/g)).toHaveLength(1);
    const site = await browser().get("/api/trends").expect(200);
    expect(site.body.total).toBe(12);
    expect((await browser().get("/api/meta")).body.has_demo).toBe(true);
  });

  test("demo data shows every stage of the curve", async () => {
    await seedDemo();
    await rescore();
    const { rows } = await query("SELECT DISTINCT trend_status FROM trends WHERE is_demo");
    expect(rows.map((row) => row.trend_status).sort()).toEqual(["fading", "new", "peaking", "rising", "steady"]);
  });
});
