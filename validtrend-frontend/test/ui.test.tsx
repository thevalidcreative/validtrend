import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { App } from "../src/App.tsx";
import { niceTop } from "../src/components/Chart.tsx";
import { curveAt, place } from "../src/components/Wave.tsx";
import { ago } from "../src/labels.ts";
import type { Meta, Trend } from "../src/types.ts";

const trend = (change: Partial<Trend> = {}): Trend => ({
  id: 1, path: "/t/1-pan-hits", type: "sound", title: "Pan hits", url: null, description: null, tags: [], submitted_by: "Ada",
  platform: "tiktok", niche: "food", countries: ["NG"], commercial_use: "unknown",
  source: { id: "community", name: "ValidTrend community", url: null, licence: null, rank: null },
  is_demo: false, spotted_at: new Date().toISOString(), updated_at: new Date().toISOString(), score: 70, score_parts: [],
  status: "rising", votes: { up: 4, down: 0, mine: null }, comments: 0, spark: [1, 2, 3], saved: false, ...change,
});
const meta: Meta = {
  features: { submissions: true, email: false, youtube: false },
  sources: { wikipedia: { on: true, last_success: null }, youtube: { on: false, last_success: null } }, has_demo: false,
};
const list = (trends: Trend[]) => ({ trends, total: trends.length, page: 1, limit: 24 });

type Answer = [status: number, body: unknown];
let answers: Record<string, Answer>;
let calls: string[];

beforeEach(() => {
  calls = [];
  answers = { "GET /api/meta": [200, meta], "GET /api/trends": [200, list([trend()])] };
  vi.stubGlobal("scrollTo", () => {});
  vi.stubGlobal("fetch", async (url: string, init: RequestInit = {}) => {
    const key = `${init.method ?? "GET"} ${url}`;
    calls.push(init.body ? `${key} ${init.body}` : key);
    const [status, body] = answers[key] ?? [404, { error: `No answer for ${key}` }];
    return new Response(JSON.stringify(body), { status });
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const open = (path = "/") => render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);

test("each trend shows its stage, score, source and update time", async () => {
  open();
  const row = (await screen.findByRole("heading", { name: "Pan hits" })).closest("li")!;
  expect(within(row).getByText("Rising")).toBeTruthy();
  expect(within(row).getByText("70")).toBeTruthy();
  expect(within(row).getByText("Added by Ada, updated just now")).toBeTruthy();
});

test("demo data is announced and every item is marked", async () => {
  answers["GET /api/meta"] = [200, { ...meta, has_demo: true }];
  answers["GET /api/trends"] = [200, list([trend({ is_demo: true })])];
  open();
  expect(await screen.findByText("Demo data is on.")).toBeTruthy();
  expect(await screen.findByText("Demo")).toBeTruthy();
});

test("a failed load explains itself and can be tried again", async () => {
  answers["GET /api/trends"] = [500, { error: "Something went wrong on our side. Try again." }];
  open();
  const alert = await screen.findByRole("alert");
  expect(alert.textContent).toContain("Something went wrong on our side");
  answers["GET /api/trends"] = [200, list([trend()])];
  await userEvent.click(within(alert).getByRole("button", { name: "Try again" }));
  expect(await screen.findByRole("heading", { name: "Pan hits" })).toBeTruthy();
});

test("an empty board and an empty search say different things", async () => {
  answers["GET /api/trends"] = [200, list([])];
  answers["GET /api/trends?status=fading"] = [200, list([])];
  open();
  expect(await screen.findByText("No trends yet")).toBeTruthy();
  await userEvent.click(screen.getByRole("button", { name: /^Fading/ }));
  expect(await screen.findByText("Nothing matches these filters")).toBeTruthy();
});

test("voting sends the vote and shows the new total", async () => {
  answers["PUT /api/trends/1/vote"] = [200, { trend: trend({ votes: { up: 5, down: 0, mine: 1 } }) }];
  open();
  await userEvent.click(await screen.findByRole("button", { name: /still hot, 4 votes/ }));
  const voted = await screen.findByRole("button", { name: /still hot, 5 votes/ });
  expect(voted.getAttribute("aria-pressed")).toBe("true");
  expect(calls).toContain('PUT /api/trends/1/vote {"value":1}');
});

test("the digest form appears only when email works", async () => {
  const { unmount } = open();
  expect(await screen.findByText("Open the RSS feed")).toBeTruthy();
  expect(screen.queryByLabelText("Email address")).toBeNull();
  unmount();
  answers["GET /api/meta"] = [200, { ...meta, features: { ...meta.features, email: true } }];
  open();
  expect(await screen.findByLabelText("Email address")).toBeTruthy();
});

test("the form is replaced by a notice when submissions are closed", async () => {
  answers["GET /api/meta"] = [200, { ...meta, features: { ...meta.features, submissions: false } }];
  open("/submit");
  expect(await screen.findByText("Submissions are closed")).toBeTruthy();
  await waitFor(() => expect(screen.queryByRole("button", { name: "Send for review" })).toBeNull());
});

test("version 1 addresses still lead somewhere", async () => {
  answers["GET /api/trends?type=sound"] = [200, list([trend({ title: "Old link works" })])];
  open("/sounds");
  expect(await screen.findByRole("heading", { name: "Old link works" })).toBeTruthy();
});

test("the curve climbs, peaks in the middle and falls", () => {
  const heights = Array.from({ length: 101 }, (_, x) => curveAt(x));
  expect(heights.indexOf(Math.min(...heights))).toBe(50);
  for (let x = 1; x <= 100; x++) {
    if (x <= 50) expect(heights[x]!).toBeLessThanOrEqual(heights[x - 1]!);
    else expect(heights[x]!).toBeGreaterThanOrEqual(heights[x - 1]!);
  }
  const placed = place([trend({ status: "fading" }), trend({ status: "new" }), ...Array.from({ length: 5 }, () => trend())]);
  expect(placed.map((dot) => dot.rank)).toEqual([2, 3, 4, 5, 1]);
});

test("axis tops and dates read well", () => {
  expect([0, 3, 19, 20, 21, 130_000].map(niceTop)).toEqual([4, 4, 20, 20, 40, 200_000]);
  const now = Date.parse("2027-01-10T12:00:00Z");
  expect(ago("2027-01-10T12:00:30Z", now)).toBe("just now");
  expect(ago("2027-01-10T09:00:00Z", now)).toBe("3 hours ago");
  expect(ago("2027-01-09T12:00:00Z", now)).toBe("yesterday");
});
