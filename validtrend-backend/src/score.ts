import type { Source, Status } from "./constants.ts";

export interface ScoreInput {
  source: Source;
  ageDays: number;
  upVotes: number;
  downVotes: number;
  /** Activity per day, oldest first, newest last. Page views for Wikipedia, "still hot" votes otherwise. */
  series: number[];
}
export interface ScorePart {
  key: "interest" | "speed" | "freshness" | "votes";
  label: string;
  points: number;
  max: number;
  detail: string;
}
export interface ScoreResult {
  score: number | null;
  status: Status;
  parts: ScorePart[];
}

export const MIN_VOTES_FOR_SCORE = 3;
export const MIN_VOTES_FOR_STATUS = 5;

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const count = (value: number, noun: string) => `${Math.round(value).toLocaleString("en-US")} ${noun}${Math.round(value) === 1 ? "" : "s"}`;

export function median(values: number[]) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
}

/**
 * Where a trend is on its curve. Falling well below its best day wins over
 * everything else, so something that spiked last week is not called "rising"
 * just because it is still above normal.
 */
export function statusOf(series: number[], smoothing: number): Status {
  if (series.length < 2) return "new";
  const recent = series.at(-1)!;
  const previous = series.at(-2)!;
  const peak = Math.max(...series.slice(-14));
  const usual = median(series.slice(-8, -1));
  if (recent < peak * 0.6) return "fading";
  if ((recent + smoothing) / (usual + smoothing) >= 1.5) return recent > previous * 1.1 ? "rising" : "peaking";
  return "steady";
}

/** A score from 0 to 100. Every part carries the sentence shown to visitors. */
export function scoreTrend(input: ScoreInput): ScoreResult {
  const { upVotes, downVotes, series } = input;
  const fromViews = input.source === "wikipedia";
  const votes = upVotes + downVotes;

  if (fromViews ? series.length === 0 : votes < MIN_VOTES_FOR_SCORE) {
    return { score: null, status: "new", parts: [] };
  }

  const smoothing = fromViews ? 1000 : 1;
  const recent = series.at(-1) ?? 0;
  const usual = median(series.slice(-8, -1));
  const ratio = (recent + smoothing) / (usual + smoothing);
  const net = upVotes - downVotes;
  const noun = fromViews ? "view" : "vote";

  const interest = fromViews
    ? 40 * clamp(Math.log10(Math.max(recent, 1) / 1000) / 3, 0, 1)
    : 40 * clamp(Math.log10(1 + Math.max(net, 0)) / 2, 0, 1);
  const speed = 40 * clamp((Math.log2(ratio) + 1) / 4, 0, 1);
  const freshness = 20 * 0.5 ** (Math.max(input.ageDays, 0) / 7);

  const parts: ScorePart[] = [
    {
      key: "interest",
      label: "Interest",
      points: Math.round(interest),
      max: 40,
      detail: fromViews
        ? `${count(recent, "page view")} on the latest day.`
        : `${upVotes} said still hot, ${downVotes} said played out.`,
    },
    {
      key: "speed",
      label: "Speed",
      points: Math.round(speed),
      max: 40,
      detail: `${count(recent, noun)} in the latest day, against a usual ${Math.round(usual).toLocaleString("en-US")}.`,
    },
    {
      key: "freshness",
      label: "Freshness",
      points: Math.round(freshness),
      max: 20,
      detail: `First spotted ${input.ageDays < 1 ? "today" : `${count(Math.floor(input.ageDays), "day")} ago`}. Halves every 7 days.`,
    },
  ];
  if (fromViews && votes > 0) {
    parts.push({
      key: "votes",
      label: "Community",
      points: clamp(net, -10, 10),
      max: 10,
      detail: `${upVotes} said still hot, ${downVotes} said played out.`,
    });
  }

  const score = clamp(parts.reduce((sum, part) => sum + part.points, 0), 0, 100);
  const enough = fromViews ? series.length >= 3 : votes >= MIN_VOTES_FOR_STATUS && input.ageDays >= 1;
  return { score, status: enough ? statusOf(series, smoothing) : "new", parts };
}
