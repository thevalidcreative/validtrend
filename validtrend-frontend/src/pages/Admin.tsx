import { useState } from "react";
import { Link } from "react-router-dom";
import { api, messageOf } from "../api.ts";
import { countriesText, LoadingRows, Problem } from "../components/TrendRow.tsx";
import { useAction, useApi, useTitle, useToast } from "../hooks.tsx";
import { ago, NICHES, PLATFORMS, TYPES } from "../labels.ts";
import type { TrendType } from "../types.ts";

interface Pending {
  id: number; type: TrendType; platform: string; title: string; url: string | null; description: string | null;
  niche: string | null; countries: string[]; tags: string[] | null; commercial_use: string; submitted_by: string | null; spotted_at: string;
}
interface Overview {
  pending: Pending[];
  reported_trends: { id: number; title: string; path: string; moderation: string; reports: number; reasons: string[] }[];
  reported_comments: { id: number; body: string; name: string; hidden: boolean; trend_title: string; reports: number; reasons: string[] }[];
  runs: { source: string; ok: boolean; items: number; message: string | null; finished_at: string }[];
  counts: { trends: number; demo: number; votes: number; subscribers: number };
  log: { action: string; target_type: string; target_id: number; created_at: string }[];
  sources: Record<"wikipedia" | "youtube", { on: boolean; last_success: string | null }>;
  email_on: boolean;
}

export function Admin() {
  useTitle("Moderation");
  const { data, error, reload } = useApi<{ available: boolean; signed_in: boolean }>("/admin/session");
  return (
    <div className="wrap page">
      <h1>Moderation</h1>
      {error ? <Problem message={error} retry={reload} /> : !data ? <LoadingRows count={2} /> : !data.available ? (
        <div className="notice"><h2>Not set up yet</h2><p>Set <code>ADMIN_PASSWORD</code> on the server and restart it. Submissions and comments open at the same time.</p></div>
      ) : data.signed_in ? <Desk onSignOut={reload} /> : <SignIn onDone={reload} />}
    </div>
  );
}

function SignIn({ onDone }: { onDone: () => void }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const send = async (password: FormDataEntryValue | null) => {
    setBusy(true);
    try {
      await api("/admin/session", { method: "POST", body: { password } });
      onDone();
    } catch (problem) {
      setError(messageOf(problem));
    } finally {
      setBusy(false);
    }
  };
  return (
    <form className="form narrow" onSubmit={(event) => { event.preventDefault(); void send(new FormData(event.currentTarget).get("password")); }}>
      <label>Admin password<input name="password" type="password" required autoComplete="current-password" /></label>
      <p role="alert" className="error-text">{error}</p>
      <button className="button primary" disabled={busy}>Sign in</button>
    </form>
  );
}

function Desk({ onSignOut }: { onSignOut: () => void }) {
  const { data, error, reload } = useApi<Overview>("/admin/overview");
  const [run, busy] = useAction();
  const toast = useToast();
  if (error) return <Problem message={error} retry={reload} />;
  if (!data) return <LoadingRows count={4} />;
  const act = (path: string, body: object, done: string) =>
    run(async () => {
      await api(path, { method: "POST", body });
      toast(done);
      reload();
    });
  return (
    <>
      <p className="admin-counts">
        {data.counts.trends} live trends, {data.counts.votes} votes, {data.counts.subscribers} digest readers{data.counts.demo > 0 && `, ${data.counts.demo} demo trends`}.
        <button type="button" className="text-button" onClick={() => run(async () => { await api("/admin/session", { method: "DELETE" }); onSignOut(); })}>Sign out</button>
      </p>

      <section>
        <h2>Waiting for review ({data.pending.length})</h2>
        {data.pending.length === 0 && <p className="muted">Nothing is waiting.</p>}
        {data.pending.map((item) => (
          <form key={item.id} className="review" onSubmit={(event) => {
            event.preventDefault();
            const fields = Object.fromEntries(new FormData(event.currentTarget));
            void act(`/admin/trends/${item.id}`, { action: "approve", ...fields }, "Approved. It is live now.");
          }}>
            <label>Title<input name="title" defaultValue={item.title} required maxLength={100} /></label>
            <p>{item.description || <span className="muted">No reason given.</span>}</p>
            <p>{item.url ? <a href={item.url} target="_blank" rel="noopener noreferrer nofollow">{item.url}</a> : <span className="muted">No safe link.</span>}</p>
            <p className="muted">{PLATFORMS[item.platform]}, {countriesText(item.countries)}, from {item.submitted_by || "Anonymous"} {ago(item.spotted_at)}{item.tags?.length ? `, tags: ${item.tags.join(", ")}` : ""}</p>
            <div className="review-fields">
              <label>Type<select name="type" defaultValue={item.type in TYPES ? item.type : "topic"}>{Object.entries(TYPES).map(([value, name]) => <option key={value} value={value}>{name}</option>)}</select></label>
              <label>Niche<select name="niche" defaultValue={item.niche ?? "other"}>{Object.entries(NICHES).map(([value, name]) => <option key={value} value={value}>{name}</option>)}</select></label>
            </div>
            <div className="actions">
              <button className="button primary" disabled={busy}>Approve</button>
              <button type="button" className="button" disabled={busy} onClick={() => act(`/admin/trends/${item.id}`, { action: "reject" }, "Rejected.")}>Reject</button>
            </div>
          </form>
        ))}
      </section>

      <section>
        <h2>Reports ({data.reported_trends.length + data.reported_comments.length})</h2>
        {data.reported_trends.length + data.reported_comments.length === 0 && <p className="muted">No open reports.</p>}
        {data.reported_trends.map((item) => (
          <div key={item.id} className="review">
            <p><strong>Trend:</strong> {item.moderation === "approved" ? <Link to={item.path}>{item.title}</Link> : item.title}</p>
            <p className="muted">{item.reports} {item.reports === 1 ? "report" : "reports"}: {[...new Set(item.reasons)].join(", ")}</p>
            <div className="actions">
              <button type="button" className="button danger" disabled={busy} onClick={() => act(`/admin/trends/${item.id}`, { action: "hide" }, "Hidden.")}>Hide trend</button>
              <button type="button" className="button" disabled={busy} onClick={() => act(`/admin/trends/${item.id}`, { action: "dismiss" }, "Report closed.")}>Keep it</button>
            </div>
          </div>
        ))}
        {data.reported_comments.map((item) => (
          <div key={item.id} className="review">
            <p><strong>Comment</strong> by {item.name} on {item.trend_title}{item.hidden && " (hidden)"}</p>
            <blockquote>{item.body}</blockquote>
            <p className="muted">{item.reports} {item.reports === 1 ? "report" : "reports"}: {[...new Set(item.reasons)].join(", ")}</p>
            <div className="actions">
              <button type="button" className="button danger" disabled={busy} onClick={() => act(`/admin/comments/${item.id}`, { action: "hide" }, "Hidden.")}>Hide comment</button>
              <button type="button" className="button" disabled={busy} onClick={() => act(`/admin/comments/${item.id}`, { action: "keep" }, "Kept and shown.")}>Keep it</button>
            </div>
          </div>
        ))}
      </section>

      <section>
        <h2>Sources</h2>
        {(["wikipedia", "youtube"] as const).map((source) => (
          <p key={source} className="source-line">
            <strong>{PLATFORMS[source]}</strong>
            <span>{!data.sources[source].on ? "Switched off" : data.sources[source].last_success ? `Last read ${ago(data.sources[source].last_success)}` : "Not read yet"}</span>
            {data.sources[source].on && (
              <button type="button" className="button" disabled={busy} onClick={() => run(async () => {
                const result = await api<{ ok: boolean; items: number; message: string | null }>("/admin/import", { method: "POST", body: { source } });
                toast(result.ok ? `Read ${result.items} items.` : `It failed: ${result.message}`);
                reload();
              })}>{busy ? "Working…" : "Read now"}</button>
            )}
          </p>
        ))}
        <p className="source-line"><strong>Email digest</strong><span>{data.email_on ? "On, every Friday at 09:00 UTC" : "Switched off"}</span></p>
        {data.runs.length > 0 && (
          <details>
            <summary>Recent runs</summary>
            <ul>{data.runs.map((item) => <li key={item.finished_at}>{item.source}, {ago(item.finished_at)}: {item.ok ? `${item.items} items` : `failed, ${item.message}`}</li>)}</ul>
          </details>
        )}
        {data.log.length > 0 && (
          <details>
            <summary>Recent decisions</summary>
            <ul>{data.log.map((item) => <li key={item.created_at}>{item.action} {item.target_type} {item.target_id}, {ago(item.created_at)}</li>)}</ul>
          </details>
        )}
      </section>
    </>
  );
}
