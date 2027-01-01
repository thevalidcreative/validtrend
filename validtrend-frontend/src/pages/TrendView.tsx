import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Copy, ExternalLink, Flag, Image, Link2, Share2 } from "lucide-react";
import { api, cardUrl, messageOf } from "../api.ts";
import { HistoryChart } from "../components/Chart.tsx";
import { ReportButton } from "../components/ReportButton.tsx";
import { countriesText, LoadingRows, Problem, SaveButton, TrendRow, VoteButtons } from "../components/TrendRow.tsx";
import { StatusTag } from "../components/Wave.tsx";
import { copy, useAction, useApi, useMeta, useTitle, useToast } from "../hooks.tsx";
import { ago, NICHES, PLATFORMS, STATUS, TYPES } from "../labels.ts";
import type { Collection, Comment, Me, Trend, TrendPage } from "../types.ts";

export function TrendView() {
  const id = useParams().id!.split("-")[0]!;
  const { data, error, loading, reload, setData } = useApi<TrendPage>(`/trends/${encodeURIComponent(id)}`);
  useTitle(data && !loading ? data.trend.title : "Trend");
  if (error) return <div className="wrap page"><h1>Trend not available</h1><Problem message={error} retry={reload} /><p><Link to="/">See all trends</Link></p></div>;
  if (!data || loading && data.trend.id !== Number(id)) return <div className="wrap page"><LoadingRows count={4} /></div>;

  const { trend } = data;
  const setTrend = (next: Trend) => setData((now) => ({ ...now, trend: next }));
  return (
    <article className="wrap page trend" key={trend.id}>
      <header>
        <p className="facts">
          <StatusTag status={trend.status} /><span>{STATUS[trend.status].hint}</span>
          {trend.is_demo && <span className="demo-tag">Demo, not a live trend</span>}
        </p>
        <h1>{trend.title}</h1>
        {trend.description && <p className="lead">{trend.description}</p>}
        <div className="actions">
          <VoteButtons trend={trend} onChange={setTrend} />
          <SaveButton trend={trend} onChange={setTrend} label />
          {trend.url && (
            <a className="button" href={trend.url} target="_blank" rel="noopener noreferrer nofollow">
              <ExternalLink aria-hidden size={18} /> Open on {PLATFORMS[trend.platform] ?? trend.platform}<span className="sr-only"> (new tab)</span>
            </a>
          )}
        </div>
      </header>

      <div className="columns">
        <div>
          <section>
            <h2>Day by day</h2>
            <HistoryChart points={data.history.points} unit={data.history.unit} status={trend.status} />
          </section>
          <section>
            <h2>Ideas to film</h2>
            <p>{data.ideas.timing}</p>
            {data.ideas.caution && <p className="caution">{data.ideas.caution}</p>}
            <ul className="ideas">{data.ideas.prompts.map((prompt) => <Idea key={prompt} text={prompt} />)}</ul>
            <p className="muted">These are written templates filled in with this trend. No AI is used.</p>
          </section>
          <Comments trend={trend} comments={data.comments} onChange={(comments) => setData((now) => ({ ...now, comments }))} />
        </div>
        <aside>
          <Score trend={trend} />
          <Facts trend={trend} />
          <Share trend={trend} />
          <AddToCollection trend={trend} />
          <ReportButton path={`/trends/${trend.id}/report`} what="trend"><Flag aria-hidden size={16} /> Report this trend</ReportButton>
        </aside>
      </div>

      {data.related.length > 0 && (
        <section>
          <h2>More like this</h2>
          <ul className="rows">
            {data.related.map((other) => (
              <TrendRow key={other.id} trend={other} onChange={(next) => setData((now) => ({ ...now, related: now.related.map((item) => (item.id === next.id ? next : item)) }))} />
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}

function Score({ trend }: { trend: Trend }) {
  return (
    <section className={`score-box ${trend.status}`}>
      <h2>Trend score</h2>
      {trend.score === null ? (
        <p>No score yet. It needs at least 3 votes, and has {trend.votes.up + trend.votes.down}.</p>
      ) : (
        <>
          <p className="score-big"><b>{trend.score}</b> out of 100</p>
          <dl>
            {trend.score_parts.map((part) => (
              <div key={part.key}>
                <dt>{part.label}</dt>
                <dd className="points">{part.points} of {part.max}</dd>
                <dd className="bar" aria-hidden="true"><i style={{ width: `${Math.max(0, (part.points / part.max) * 100)}%` }} /></dd>
                <dd className="detail">{part.detail}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
      <Link to="/how-it-works#score">How scores work</Link>
    </section>
  );
}

const COMMERCIAL = {
  yes: "The person who added it says it is cleared for business accounts. Check in the app before you post.",
  no: "Not cleared for business accounts, says the person who added it.",
  unknown: "Not known. Business accounts should check in the app first.",
};

function Facts({ trend }: { trend: Trend }) {
  const date = (value: string) => new Date(value).toLocaleString("en", { dateStyle: "medium", timeStyle: "short" });
  return (
    <section>
      <h2>Details</h2>
      <dl className="details">
        <dt>Source</dt>
        <dd>
          {trend.source.url ? <a href={trend.source.url}>{trend.source.name}</a> : trend.source.name}
          {trend.source.licence && `, ${trend.source.licence}`}
          {trend.source.id === "community" && `, added by ${trend.submitted_by || "Anonymous"}`}
          {trend.source.id === "youtube" && trend.submitted_by && `, channel ${trend.submitted_by}`}
          {trend.source.rank && `, best place ${trend.source.rank}`}
        </dd>
        <dt>Updated</dt><dd><time dateTime={trend.updated_at} title={date(trend.updated_at)}>{ago(trend.updated_at)}</time></dd>
        <dt>First spotted</dt><dd><time dateTime={trend.spotted_at} title={date(trend.spotted_at)}>{ago(trend.spotted_at)}</time></dd>
        <dt>Type</dt><dd>{TYPES[trend.type]}</dd>
        {trend.niche && <><dt>Niche</dt><dd><Link to={`/?niche=${trend.niche}`}>{NICHES[trend.niche] ?? trend.niche}</Link></dd></>}
        <dt>Where</dt><dd>{countriesText(trend.countries, 10)}</dd>
        {trend.type === "sound" && <><dt>Business use</dt><dd>{COMMERCIAL[trend.commercial_use]}</dd></>}
        {trend.tags.length > 0 && <><dt>Tags</dt><dd className="tags">{trend.tags.map((tag) => <Link key={tag} to={`/?q=${encodeURIComponent(tag)}`}>#{tag}</Link>)}</dd></>}
      </dl>
    </section>
  );
}

function Idea({ text }: { text: string }) {
  const toast = useToast();
  return (
    <li>
      <span>{text}</span>
      <button type="button" className="icon-button" aria-label="Copy this idea" onClick={async () => toast((await copy(text)) ? "Idea copied." : "Your browser blocked copying.")}>
        <Copy aria-hidden size={17} />
      </button>
    </li>
  );
}

function Share({ trend }: { trend: Trend }) {
  const toast = useToast();
  const url = `${window.location.origin}${trend.path}`;
  return (
    <section>
      <h2>Share</h2>
      <div className="stack">
        <button type="button" className="button" onClick={async () => toast((await copy(url)) ? "Link copied." : "Your browser blocked copying.")}><Link2 aria-hidden size={18} /> Copy link</button>
        {"share" in navigator && (
          <button type="button" className="button" onClick={() => void navigator.share({ title: trend.title, url }).catch(() => {})}><Share2 aria-hidden size={18} /> Share to an app</button>
        )}
        <a className="button" href={cardUrl(trend.id)} download={`validtrend-${trend.id}.png`}><Image aria-hidden size={18} /> Download card</a>
      </div>
    </section>
  );
}

function AddToCollection({ trend }: { trend: Trend }) {
  const { data, error, reload, setData } = useApi<Me>("/me");
  const [run, busy] = useAction();
  const update = (collection: Collection) =>
    setData((now) => ({ ...now, collections: now.collections.some((item) => item.id === collection.id) ? now.collections.map((item) => (item.id === collection.id ? collection : item)) : [collection, ...now.collections] }));
  const toggle = (collection: Collection) =>
    run(async () => {
      const has = collection.trend_ids.includes(trend.id);
      await api(`/collections/${collection.id}/trends/${trend.id}`, { method: has ? "DELETE" : "PUT" });
      update({ ...collection, trend_ids: has ? collection.trend_ids.filter((id) => id !== trend.id) : [trend.id, ...collection.trend_ids] });
    });
  const create = (form: HTMLFormElement) =>
    run(async () => {
      const { collection } = await api<{ collection: Collection }>("/collections", { method: "POST", body: { name: new FormData(form).get("name") } });
      update(collection);
      form.reset();
      await api(`/collections/${collection.id}/trends/${trend.id}`, { method: "PUT" });
      update({ ...collection, trend_ids: [trend.id] });
    });
  return (
    <section>
      <h2>Collections</h2>
      {error && <Problem message={error} retry={reload} />}
      {data?.collections.map((collection) => (
        <label key={collection.id} className="check">
          <input type="checkbox" checked={collection.trend_ids.includes(trend.id)} disabled={busy} onChange={() => toggle(collection)} /> {collection.name}
        </label>
      ))}
      <form className="inline-form" onSubmit={(event) => { event.preventDefault(); void create(event.currentTarget); }}>
        <label className="sr-only" htmlFor="new-collection">New collection name</label>
        <input id="new-collection" name="name" required maxLength={60} placeholder="New collection" />
        <button className="button" disabled={busy || !data}>Create</button>
      </form>
    </section>
  );
}

function Comments({ trend, comments, onChange }: { trend: Trend; comments: Comment[]; onChange: (comments: Comment[]) => void }) {
  const meta = useMeta();
  const [error, setError] = useState("");
  const [run, busy] = useAction();
  const send = (form: HTMLFormElement) =>
    run(async () => {
      setError("");
      try {
        const { comment } = await api<{ comment: Comment | null }>(`/trends/${trend.id}/comments`, { method: "POST", body: Object.fromEntries(new FormData(form)) });
        if (comment) onChange([comment, ...comments]);
        form.reset();
      } catch (problem) {
        setError(messageOf(problem));
      }
    });
  return (
    <section>
      <h2>Comments</h2>
      {meta?.features.submissions ? (
        <form className="form" onSubmit={(event) => { event.preventDefault(); void send(event.currentTarget); }}>
          <label>Your comment<textarea name="body" required minLength={2} maxLength={500} rows={3} placeholder="How are you using it?" aria-describedby="comment-error" /></label>
          <label>Name (optional)<input name="name" maxLength={40} autoComplete="nickname" /></label>
          <input className="trap" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
          <p id="comment-error" role="alert" className="error-text">{error}</p>
          <button className="button" disabled={busy}>{busy ? "Posting…" : "Post comment"}</button>
        </form>
      ) : meta && <p className="muted">Comments are closed until this site has a moderator.</p>}
      {comments.length === 0 ? <p className="muted">No comments yet.</p> : (
        <ul className="comments">
          {comments.map((comment) => (
            <li key={comment.id}>
              <p><strong>{comment.name}</strong> <span className="muted">{ago(comment.created_at)}</span></p>
              <p>{comment.body}</p>
              {comment.mine ? (
                <button type="button" className="text-button" disabled={busy} onClick={() => run(async () => {
                  await api(`/comments/${comment.id}`, { method: "DELETE" });
                  onChange(comments.filter((item) => item.id !== comment.id));
                })}>Delete my comment</button>
              ) : <ReportButton path={`/comments/${comment.id}/report`} what="comment">Report</ReportButton>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
