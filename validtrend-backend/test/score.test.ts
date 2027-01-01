import { expect, test } from "vitest";
import { scoreTrend, statusOf } from "../src/score.ts";

const views = (series: number[], more = {}) => scoreTrend({ source: "wikipedia", ageDays: 0, upVotes: 0, downVotes: 0, series, ...more });
const votes = (upVotes: number, downVotes: number, series: number[], ageDays = 3) =>
  scoreTrend({ source: "community", ageDays, upVotes, downVotes, series });

test("status follows the shape of the curve", () => {
  expect(statusOf([1000, 1000, 1000, 9000], 1000)).toBe("rising");
  expect(statusOf([1000, 1000, 1000, 9000, 9100], 1000)).toBe("peaking");
  expect(statusOf([5000, 5100, 5000, 5050], 1000)).toBe("steady");
  // Still well above normal, but far below its best day.
  expect(statusOf([1000, 1000, 1000, 90000, 30000], 1000)).toBe("fading");
  expect(statusOf([5000], 1000)).toBe("new");
});

test("nothing is scored without enough evidence", () => {
  expect(votes(2, 0, [0, 2])).toEqual({ score: null, status: "new", parts: [] });
  expect(views([])).toMatchObject({ score: null });
  // Scored at three votes, but the status waits for five.
  expect(votes(3, 0, [0, 0, 3])).toMatchObject({ status: "new", score: expect.any(Number) });
  // A burst in the first day says nothing about direction yet.
  expect(votes(20, 0, [0, 20], 0.2).status).toBe("new");
});

test("the score is the sum of its parts and stays within 0 to 100", () => {
  for (const result of [views([1000, 1000, 5_000_000], { upVotes: 50 }), votes(5000, 0, [0, 0, 5000], 0), votes(0, 60, [0, 0, 0], 400)]) {
    const sum = result.parts.reduce((total, part) => total + part.points, 0);
    expect(result.score).toBe(Math.max(0, Math.min(100, sum)));
    for (const part of result.parts) expect(part.points).toBeLessThanOrEqual(part.max);
  }
});

test("faster, newer and better liked trends score higher", () => {
  expect(votes(20, 0, [1, 1, 18]).score!).toBeGreaterThan(votes(20, 0, [7, 7, 6]).score!);
  expect(votes(20, 0, [5, 5, 10], 2).score!).toBeGreaterThan(votes(20, 0, [5, 5, 10], 20).score!);
  expect(votes(20, 0, [5, 5, 10]).score!).toBeGreaterThan(votes(20, 15, [5, 5, 10]).score!);
});

test("YouTube items are scored from votes only", () => {
  expect(scoreTrend({ source: "youtube", ageDays: 1, upVotes: 0, downVotes: 0, series: [0, 0] }).score).toBeNull();
});
