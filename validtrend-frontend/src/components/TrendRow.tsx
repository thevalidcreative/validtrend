import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Bookmark, Flame, TrendingDown } from "lucide-react";
import { api } from "../api.ts";
import { useAction, useToast } from "../hooks.tsx";
import { ago, countryName, NICHES, PLATFORMS, TYPES } from "../labels.ts";
import type { Trend } from "../types.ts";
import { Spark } from "./Chart.tsx";
import { StatusTag } from "./Wave.tsx";

type Change = (trend: Trend) => void;

export function useVote(trend: Trend, onChange: Change) {
  const [run, busy] = useAction();
  const vote = (value: 1 | -1) =>
    run(async () => {
      const next = trend.votes.mine === value ? 0 : value;
      onChange((await api<{ trend: Trend }>(`/trends/${trend.id}/vote`, { method: "PUT", body: { value: next } })).trend);
    });
  return [vote, busy] as const;
}

export function VoteButtons({ trend, onChange }: { trend: Trend; onChange: Change }) {
  const [vote, busy] = useVote(trend, onChange);
  return (
    <div className="votes" role="group" aria-label="Your vote">
      <button type="button" className="button hot" aria-pressed={trend.votes.mine === 1} disabled={busy} onClick={() => vote(1)}>
        <Flame aria-hidden size={18} /> Still hot <b>{trend.votes.up}</b>
      </button>
      <button type="button" className="button" aria-pressed={trend.votes.mine === -1} disabled={busy} onClick={() => vote(-1)}>
        <TrendingDown aria-hidden size={18} /> Played out <b>{trend.votes.down}</b>
      </button>
    </div>
  );
}

export function SaveButton({ trend, onChange, label = false }: { trend: Trend; onChange: Change; label?: boolean }) {
  const [run, busy] = useAction();
  const toast = useToast();
  const save = () =>
    run(async () => {
      const { saved } = await api<{ saved: boolean }>(`/trends/${trend.id}/save`, { method: "PUT", body: { saved: !trend.saved } });
      onChange({ ...trend, saved });
      toast(saved ? "Saved to your watchlist." : "Removed from your watchlist.");
    });
  return (
    <button type="button" className={label ? "button" : "icon-button"} aria-pressed={trend.saved} disabled={busy} onClick={save}
      aria-label={label ? undefined : `Save ${trend.title}`}>
      <Bookmark aria-hidden size={19} fill={trend.saved ? "currentColor" : "none"} />
      {label && (trend.saved ? "Saved" : "Save")}
    </button>
  );
}

export function countriesText(codes: string[], max = 3) {
  if (!codes.length) return "Worldwide";
  const names = codes.slice(0, max).map(countryName).join(", ");
  return codes.length > max ? `${names} and ${codes.length - max} more` : names;
}

export const sourceText = (trend: Trend) =>
  trend.source.id === "community" ? `Added by ${trend.submitted_by || "Anonymous"}` : trend.source.name;

export function TrendRow({ trend, rank, onChange, note }: { trend: Trend; rank?: number; onChange: Change; note?: ReactNode }) {
  const [vote, busy] = useVote(trend, onChange);
  const kind = [trend.type === "topic" && trend.platform === "wikipedia" ? "" : PLATFORMS[trend.platform], TYPES[trend.type].toLowerCase()].filter(Boolean).join(" ");
  return (
    <li className="row">
      {rank !== undefined && <span className="rank" aria-hidden="true">{rank}</span>}
      <div className="row-main">
        <h3>
          <Link to={trend.path}>{trend.title}</Link>
          {trend.is_demo && <span className="demo-tag">Demo</span>}
        </h3>
        <p className="facts">
          <StatusTag status={trend.status} />
          <span className="kind">{kind}</span>
          {trend.niche && <span>{NICHES[trend.niche] ?? trend.niche}</span>}
          <span>{countriesText(trend.countries)}</span>
        </p>
        <p className="source">{sourceText(trend)}, updated {ago(trend.updated_at)}</p>
        {note}
      </div>
      <Spark values={trend.spark} status={trend.status} />
      <p className="score">
        {trend.score === null ? <span className="no-score">No score yet</span> : <><b>{trend.score}</b><span><span className="sr-only">score out of </span><span aria-hidden="true">/</span>100</span></>}
      </p>
      <div className="row-actions">
        <button type="button" className="vote-mini" aria-pressed={trend.votes.mine === 1} disabled={busy} onClick={() => vote(1)} aria-label={`${trend.title} is still hot, ${trend.votes.up} votes`}>
          <Flame aria-hidden size={18} fill={trend.votes.mine === 1 ? "currentColor" : "none"} /> {trend.votes.up}
        </button>
        <SaveButton trend={trend} onChange={onChange} />
      </div>
    </li>
  );
}

export function LoadingRows({ count = 6 }: { count?: number }) {
  return (
    <div role="status" className="loading">
      <span className="sr-only">Loading</span>
      {Array.from({ length: count }, (_, i) => <div key={i} className="row-ghost" aria-hidden="true"><i /><i /><i /></div>)}
    </div>
  );
}

export function Problem({ message, retry }: { message: string; retry?: () => void }) {
  return (
    <div className="notice" role="alert">
      <p>{message}</p>
      {retry && <button type="button" className="button" onClick={retry}>Try again</button>}
    </div>
  );
}
