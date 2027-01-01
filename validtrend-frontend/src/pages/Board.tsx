import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { LoadingRows, Problem, TrendRow } from "../components/TrendRow.tsx";
import { Wave } from "../components/Wave.tsx";
import { useApi, useMeta, useTitle } from "../hooks.tsx";
import { COUNTRIES, DAYS, NICHES, PLATFORMS, SORTS, TYPES } from "../labels.ts";
import type { Status, TrendList } from "../types.ts";

const FILTERS: [key: string, label: string, any: string, options: Record<string, string>][] = [
  ["type", "Type", "All types", TYPES],
  ["niche", "Niche", "All niches", NICHES],
  ["country", "Country", "All countries", COUNTRIES],
  ["platform", "Platform", "All platforms", PLATFORMS],
  ["days", "First spotted", "Any time", DAYS],
];

export function Board() {
  useTitle("ValidTrend");
  const meta = useMeta();
  const [params, setParams] = useSearchParams();
  const [open, setOpen] = useState(false);
  const { data, error, loading, reload, setData } = useApi<TrendList>(`/trends${params.size ? `?${params}` : ""}`);

  const set = (key: string, value: string) => {
    // The router redraws a little later than it changes the address. Starting from
    // the address keeps a second quick change from undoing the first.
    const next = new URLSearchParams(window.location.search);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== "page") next.delete("page");
    setParams(next, { replace: key === "q", preventScrollReset: true });
  };

  const active = FILTERS.filter(([key]) => params.get(key));
  const narrowed = active.length > 0 || params.has("q") || params.has("status");
  const first = data ? (data.page - 1) * data.limit : 0;
  const pages = data ? Math.ceil(data.total / data.limit) : 1;

  return (
    <>
      <section className="hero">
        <div className="wrap">
          <h1>Catch it on the way up</h1>
          <p>Trends for short-video creators. Each one shows how far along it is, and where the data comes from.</p>
          <Wave trends={data?.trends ?? []} base={first} selected={params.get("status") ?? ""} onSelect={(status: Status | "") => set("status", status)} />
        </div>
      </section>

      <div className="wrap board">
        <div className="toolbar">
          <SearchBox value={params.get("q") ?? ""} onChange={(value) => set("q", value)} />
          <button type="button" className="button filter-toggle" aria-expanded={open} aria-controls="filters" onClick={() => setOpen(!open)}>
            <SlidersHorizontal aria-hidden size={18} /> Filters{active.length > 0 && ` (${active.length})`}
          </button>
        </div>
        <div id="filters" className="filters" data-open={open}>
          {FILTERS.map(([key, label, any, options]) => (
            <label key={key}>
              <span>{label}</span>
              <select value={params.get(key) ?? ""} onChange={(event) => set(key, event.target.value)}>
                <option value="">{any}</option>
                {Object.entries(options).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
              </select>
            </label>
          ))}
          <label>
            <span>Order</span>
            <select value={params.get("sort") ?? "score"} onChange={(event) => set("sort", event.target.value === "score" ? "" : event.target.value)}>
              {Object.entries(SORTS).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
            </select>
          </label>
        </div>

        <div className="list-head">
          <h2 aria-live="polite">{data && !error ? `${data.total.toLocaleString("en")} ${data.total === 1 ? "trend" : "trends"}` : "Trends"}</h2>
          {narrowed && <button type="button" className="text-button" onClick={() => setParams({}, { preventScrollReset: true })}><X aria-hidden size={16} /> Clear filters</button>}
          <Link to="/how-it-works#score">How scores work</Link>
        </div>

        {error ? <Problem message={error} retry={reload} /> : !data ? <LoadingRows /> : data.trends.length === 0 ? (
          <div className="notice">
            <h3>{narrowed ? "Nothing matches these filters" : "No trends yet"}</h3>
            <p>{narrowed ? "Try fewer filters or another word." : "The board fills up as creators add trends and Wikipedia topics are read."}</p>
            {!narrowed && meta?.features.submissions && <Link className="button primary" to="/submit">Add the first trend</Link>}
          </div>
        ) : (
          <ol className="rows" aria-busy={loading}>
            {data.trends.map((trend, i) => (
              <TrendRow key={trend.id} trend={trend} rank={first + i + 1}
                onChange={(next) => setData((now) => ({ ...now, trends: now.trends.map((item) => (item.id === next.id ? next : item)) }))} />
            ))}
          </ol>
        )}

        {data && pages > 1 && (
          <nav className="pager" aria-label="Pages">
            <button type="button" className="button" disabled={data.page <= 1} onClick={() => set("page", String(data.page - 1))}>Previous</button>
            <span>Page {data.page} of {pages}</span>
            <button type="button" className="button" disabled={data.page >= pages} onClick={() => set("page", String(data.page + 1))}>Next</button>
          </nav>
        )}
      </div>
    </>
  );
}

/** Waits for a pause in typing before it searches. */
function SearchBox({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [text, setText] = useState(value);
  const [known, setKnown] = useState(value);
  if (value !== known) {
    // The address changed elsewhere, for example with "Clear filters" or the back button.
    setKnown(value);
    if (value !== text.trim()) setText(value);
  }
  useEffect(() => {
    if (text.trim() === value) return;
    const timer = window.setTimeout(() => onChange(text.trim()), 300);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only typing should start the timer
  }, [text]);
  return (
    <form role="search" className="search" onSubmit={(event) => { event.preventDefault(); onChange(text.trim()); }}>
      <Search aria-hidden size={19} />
      <input type="search" aria-label="Search trends" placeholder="Search trends and tags" maxLength={100} value={text} onChange={(event) => setText(event.target.value)} />
    </form>
  );
}
