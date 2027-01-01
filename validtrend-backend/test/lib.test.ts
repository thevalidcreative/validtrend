import { expect, test } from "vitest";
import { cardPng, cardSvg, wrap } from "../src/lib/card.ts";
import { ideasFor } from "../src/lib/ideas.ts";
import { networkOf } from "../src/lib/identity.ts";
import { canonicalUrl, hasLink, safeUrl, urlKey } from "../src/lib/urls.ts";
import { STATUSES, TYPES } from "../src/constants.ts";
import { isTopic } from "../src/sources/wikipedia.ts";
import type { Trend } from "../src/trends.ts";

test("links must belong to the platform", () => {
  expect(canonicalUrl("tiktok", "https://tiktok.com/@a/video/1?is_copy=1#x")).toBe("https://www.tiktok.com/@a/video/1");
  expect(canonicalUrl("tiktok", "http://m.tiktok.com/@a/video/1/")).toBe("https://www.tiktok.com/@a/video/1");
  expect(canonicalUrl("tiktok", "https://vm.tiktok.com/ZMabc/")).toBe("https://vm.tiktok.com/ZMabc");
  for (const bad of [
    "javascript:alert(1)", "https://tiktok.com.evil.test/@a", "https://eviltiktok.com/a", "https://user:pw@tiktok.com/a",
    "https://www.tiktok.com/", "https://tiktok.com:8080/a", "not a link", "data:text/html,x",
  ]) expect(canonicalUrl("tiktok", bad), bad).toBeNull();
});

test("the same YouTube video is recognised in every form", () => {
  const forms = ["https://youtu.be/abcdef12345?si=x", "https://www.youtube.com/watch?v=abcdef12345&t=3", "https://youtube.com/shorts/abcdef12345", "https://m.youtube.com/watch?v=abcdef12345"];
  expect(new Set(forms.map((form) => urlKey(canonicalUrl("youtube", form)!))).size).toBe(1);
});

test("unsafe stored links are never returned", () => {
  expect(safeUrl("javascript:alert(1)")).toBeNull();
  expect(safeUrl("https://a.test")).toBe("https://a.test");
  expect(hasLink("buy at cheap-views.shop")).toBe(true);
  expect(hasLink("Works. Best with four shots.")).toBe(false);
});

test("addresses in one IPv6 network count together", () => {
  expect(networkOf("2001:db8:1:2::5")).toBe(networkOf("2001:db8:1:2:aaaa::9"));
  expect(networkOf("2001:db8:1:2::5")).not.toBe(networkOf("2001:db8:1:3::5"));
  expect(networkOf("::ffff:10.0.0.1")).toBe("10.0.0.1");
});

test("Wikipedia housekeeping and adult pages are skipped", () => {
  for (const page of ["Main_Page", "Special:Search", "Wikipedia:Featured_pictures", "Deaths_in_2027", "Pornhub", "XXX_(film_series)", "2027"]) {
    expect(isTopic(page), page).toBe(false);
  }
  for (const page of ["Sussex", "Category_theory", "Solar_eclipse", "Search_engine", "Wikipedia_Zero"]) expect(isTopic(page), page).toBe(true);
});

test("every type and status has ideas, and news topics carry a caution", () => {
  for (const type of TYPES) for (const status of STATUSES) {
    const ideas = ideasFor({ type, status, title: "#Thing", niche: "food", source: "community" });
    expect(ideas.prompts.length).toBeGreaterThanOrEqual(4);
    expect(ideas.timing).toBeTruthy();
    expect(ideas.caution).toBeNull();
  }
  expect(ideasFor({ type: "topic", status: "new", title: "X", niche: null, source: "wikipedia" }).caution).toMatch(/bad news/);
});

test("share cards escape titles, fit long words and render as PNG", async () => {
  expect(wrap("a ".repeat(200), 10, 3)).toHaveLength(3);
  expect(wrap("x".repeat(50), 20, 3).every((line) => line.length <= 20)).toBe(true);
  const trend = {
    title: "<script>&\u0000 \"quotes\"", status: "rising", score: 80, is_demo: true, spark: [1, 4, 9],
    updated_at: new Date(), source: { name: "ValidTrend community" },
  } as unknown as Trend;
  expect(cardSvg(trend)).not.toContain("<script>");
  expect(cardSvg(trend)).toContain("DEMO DATA");
  const png = await cardPng(trend);
  expect(png.subarray(1, 4).toString()).toBe("PNG");
  expect(png.length).toBeGreaterThan(8000);
});
