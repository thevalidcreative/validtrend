export type TrendType = "sound" | "video" | "hashtag" | "topic" | "format";
export type Status = "new" | "rising" | "peaking" | "steady" | "fading";

export interface ScorePart {
  key: string;
  label: string;
  points: number;
  max: number;
  detail: string;
}
export interface Trend {
  id: number;
  path: string;
  type: TrendType;
  title: string;
  url: string | null;
  description: string | null;
  tags: string[];
  submitted_by: string | null;
  platform: string;
  niche: string | null;
  countries: string[];
  commercial_use: "unknown" | "yes" | "no";
  source: { id: "community" | "wikipedia" | "youtube"; name: string; url: string | null; licence: string | null; rank: number | null };
  is_demo: boolean;
  spotted_at: string;
  updated_at: string;
  score: number | null;
  score_parts: ScorePart[];
  status: Status;
  votes: { up: number; down: number; mine: 1 | -1 | null };
  comments: number;
  spark: number[];
  saved: boolean;
}
export interface TrendList {
  trends: Trend[];
  total: number;
  page: number;
  limit: number;
}
export interface Comment {
  id: number;
  name: string;
  body: string;
  created_at: string;
  mine: boolean | null;
}
export interface TrendPage {
  trend: Trend;
  history: { unit: string; points: { day: string; value: number }[] };
  ideas: { timing: string; prompts: string[]; caution: string | null };
  related: Trend[];
  comments: Comment[];
}
export interface Collection {
  id: string;
  name: string;
  shared: boolean;
  trend_ids: number[];
}
export interface Me {
  watchlist: (Trend & { saved_status: Status; saved_at: string })[];
  collections: Collection[];
}
interface SourceState {
  on: boolean;
  last_success: string | null;
}
export interface Meta {
  features: { submissions: boolean; email: boolean; youtube: boolean };
  sources: { wikipedia: SourceState; youtube: SourceState };
  has_demo: boolean;
}
