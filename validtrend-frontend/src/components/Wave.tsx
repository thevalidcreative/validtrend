import type { CSSProperties } from "react";
import { Link } from "react-router-dom";
import { STATUS, STATUSES } from "../labels.ts";
import type { Status, Trend } from "../types.ts";

/** Height of the curve, in percent from the top, at a horizontal position in percent: a climb, a peak, a shoulder and a fall. */
export function curveAt(x: number) {
  if (x <= 50) return 90 - 80 * Math.exp(-(((x - 50) / 17) ** 2));
  const t = Math.min((x - 50) / 25, 1);
  const shoulder = 1 - 0.28 * t * t * (3 - 2 * t);
  return 90 - (80 * shoulder) / (1 + Math.exp((x - 86) / 4));
}
const LINE = Array.from({ length: 101 }, (_, x) => `${x ? "L" : "M"}${x * 10} ${(curveAt(x) * 2.4).toFixed(1)}`).join("");

const PER_ZONE = 3;

/** Places trends on the curve by status. Numbers match the list under it. */
export function place(trends: Trend[]) {
  return STATUSES.flatMap((status, zone) => {
    const members = trends.map((trend, i) => ({ trend, rank: i + 1 })).filter(({ trend }) => trend.status === status).slice(0, PER_ZONE);
    return members.map((member, i) => {
      const x = zone * 20 + (20 * (i + 1)) / (members.length + 1);
      return { ...member, x, y: curveAt(x) };
    });
  });
}

/** The main picture of the site: where each trend is on its way up, over or down. Each zone is also a filter. */
export function Wave({ trends, selected, onSelect, base }: { trends: Trend[]; selected: string; onSelect: (status: Status | "") => void; base: number }) {
  return (
    <div className="wave">
      <div className="wave-plot" role="group" aria-label="Trends placed by stage">
        <svg viewBox="0 0 1000 240" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="wave-stroke">
              <stop offset="0" stopColor="#b39bff" /><stop offset=".3" stopColor="#2aa5ff" /><stop offset=".5" stopColor="#ff3355" />
              <stop offset=".7" stopColor="#5fd0a0" /><stop offset="1" stopColor="#8b93a7" />
            </linearGradient>
          </defs>
          <path d={`${LINE}L1000 240L0 240Z`} fill="url(#wave-stroke)" opacity=".16" />
          <path d={LINE} fill="none" stroke="url(#wave-stroke)" strokeWidth="5" vectorEffect="non-scaling-stroke" />
        </svg>
        {place(trends).map(({ trend, rank, x, y }) => (
          <Link key={trend.id} to={trend.path} className={`wave-dot ${trend.status}`} style={{ "--x": `${x}%`, "--y": `${y}%` } as CSSProperties}
            aria-label={`Number ${base + rank}, ${trend.title}, ${STATUS[trend.status].label}`}>
            {base + rank}
            <span className="wave-name" aria-hidden="true">{trend.title}</span>
          </Link>
        ))}
      </div>
      <div className="wave-zones" role="group" aria-label="Show only one stage">
        {STATUSES.map((status) => (
          <button key={status} type="button" className={status} aria-pressed={selected === status} onClick={() => onSelect(selected === status ? "" : status)}>
            <strong>{STATUS[status].label}</strong>
            <span>{STATUS[status].hint}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

const AT: Record<Status, number> = { new: 10, rising: 30, peaking: 50, steady: 68, fading: 90 };

/** A status name with a tiny curve, so colour is never the only clue. */
export function StatusTag({ status }: { status: Status }) {
  const x = AT[status];
  return (
    <span className={`status ${status}`} title={STATUS[status].hint}>
      <svg viewBox="0 0 1000 300" width="34" height="14" aria-hidden="true" preserveAspectRatio="none">
        <path d={LINE} fill="none" stroke="currentColor" strokeWidth="2" opacity=".55" vectorEffect="non-scaling-stroke" />
        <ellipse cx={x * 10} cy={curveAt(x) * 2.4} rx="105" ry="76" fill="currentColor" />
      </svg>
      {STATUS[status].label}
    </span>
  );
}
