import type { Status, TrendType } from "./types.ts";

export const STATUS: Record<Status, { label: string; hint: string }> = {
  new: { label: "New", hint: "Too early to tell" },
  rising: { label: "Rising", hint: "Climbing above its usual level" },
  peaking: { label: "Peaking", hint: "Near its highest" },
  steady: { label: "Steady", hint: "Holding its usual level" },
  fading: { label: "Fading", hint: "Well below its best day" },
};
export const STATUSES = Object.keys(STATUS) as Status[];

export const TYPES: Record<TrendType, string> = { sound: "Sound", video: "Video", hashtag: "Hashtag", format: "Format", topic: "Topic" };
export const PLATFORMS: Record<string, string> = { tiktok: "TikTok", youtube: "YouTube", instagram: "Instagram", wikipedia: "Wikipedia" };
export const NICHES: Record<string, string> = {
  beauty: "Beauty", books: "Books", business: "Business", comedy: "Comedy", education: "Education", faith: "Faith", fashion: "Fashion",
  "film-tv": "Film and TV", fitness: "Fitness", food: "Food", gaming: "Gaming", home: "Home", music: "Music", news: "News",
  parenting: "Parenting", pets: "Pets", sport: "Sport", tech: "Tech", travel: "Travel", other: "Other",
};
export const DAYS: Record<string, string> = { "1": "Last 24 hours", "7": "Last 7 days", "30": "Last 30 days" };
export const SORTS: Record<string, string> = { score: "Highest score", newest: "Newest", votes: "Most votes" };

const CODES =
  "AE AR AT AU BD BE BG BR CA CH CI CL CM CO CZ DE DK DZ EC EG ES ET FI FR GB GH GR HK HR HU ID IE IL IN IT JM JP KE KR LK LT LV MA MM MX MY NG NL NO NP NZ PE PH PK PL PT RO RS RU RW SA SE SG SI SK SN TH TN TR TW TZ UA UG US UY VN ZA ZM ZW";
const names = new Intl.DisplayNames(["en"], { type: "region" });
export const countryName = (code: string) => names.of(code) ?? code;
export const COUNTRIES: Record<string, string> = Object.fromEntries(
  CODES.split(" ").map((code) => [code, countryName(code)] as const).sort((a, b) => a[1].localeCompare(b[1])),
);

const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
export function ago(date: string, now = Date.now()) {
  const minutes = Math.round((new Date(date).getTime() - now) / 60_000);
  if (minutes > -1) return "just now";
  if (minutes > -60) return relative.format(minutes, "minute");
  if (minutes > -60 * 24) return relative.format(Math.round(minutes / 60), "hour");
  if (minutes > -60 * 24 * 45) return relative.format(Math.round(minutes / 1440), "day");
  return new Date(date).toLocaleDateString("en", { year: "numeric", month: "short", day: "numeric" });
}
const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
export const short = (value: number) => compact.format(value);
export const dayLabel = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString("en", { month: "short", day: "numeric", timeZone: "UTC" });
