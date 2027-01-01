import { useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api.ts";
import { LoadingRows, Problem, TrendRow } from "../components/TrendRow.tsx";
import { copy, useAction, useApi, useTitle, useToast } from "../hooks.tsx";
import { ago, STATUS } from "../labels.ts";
import type { Collection, Me, Trend } from "../types.ts";

export function Lists() {
  useTitle("My lists");
  const { data, error, reload, setData } = useApi<Me>("/me");
  const [run, busy] = useAction();
  const create = (form: HTMLFormElement) =>
    run(async () => {
      const { collection } = await api<{ collection: Collection }>("/collections", { method: "POST", body: { name: new FormData(form).get("name") } });
      form.reset();
      setData((now) => ({ ...now, collections: [collection, ...now.collections] }));
    });
  return (
    <div className="wrap page">
      <h1>My lists</h1>
      <p className="lead">Your lists belong to this browser. Clearing its cookies removes them.</p>
      {error ? <Problem message={error} retry={reload} /> : !data ? <LoadingRows count={3} /> : (
        <>
          <section>
            <h2>Watchlist</h2>
            {data.watchlist.length === 0 ? (
              <div className="notice"><p>Save a trend and you will see here whether it has moved since.</p><Link className="button" to="/">Find trends</Link></div>
            ) : (
              <ul className="rows">
                {data.watchlist.map((trend) => (
                  <TrendRow key={trend.id} trend={trend}
                    onChange={(next) => setData((now) => ({ ...now, watchlist: now.watchlist.flatMap((item) => (item.id !== next.id ? [item] : next.saved ? [{ ...item, ...next }] : [])) }))}
                    note={<p className="moved">{trend.saved_status === trend.status ? `Still ${STATUS[trend.status].label.toLowerCase()} since you saved it ${ago(trend.saved_at)}.` : <><strong>Moved from {STATUS[trend.saved_status].label.toLowerCase()} to {STATUS[trend.status].label.toLowerCase()}</strong> since you saved it {ago(trend.saved_at)}.</>}</p>} />
                ))}
              </ul>
            )}
          </section>
          <section>
            <h2>Collections</h2>
            <form className="inline-form" onSubmit={(event) => { event.preventDefault(); void create(event.currentTarget); }}>
              <label className="sr-only" htmlFor="collection-name">New collection name</label>
              <input id="collection-name" name="name" required maxLength={60} placeholder="Name, such as March ideas" />
              <button className="button" disabled={busy}>Create</button>
            </form>
            <ul className="collections">
              {data.collections.map((collection) => (
                <li key={collection.id}>
                  <Link to={`/c/${collection.id}`}>{collection.name}</Link>
                  <span className="muted">{collection.trend_ids.length} {collection.trend_ids.length === 1 ? "trend" : "trends"}, {collection.shared ? "shared by link" : "private"}</span>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}

interface CollectionData {
  collection: { id: string; name: string; shared: boolean; mine: boolean };
  trends: Trend[];
}

export function CollectionPage() {
  const { id } = useParams();
  const { data, error, loading, reload, setData } = useApi<CollectionData>(`/collections/${id}`);
  const [run, busy] = useAction();
  const toast = useToast();
  const navigate = useNavigate();
  useTitle(data?.collection.name ?? "Collection");
  if (error) return <div className="wrap page"><h1>Collection not available</h1><Problem message={error} retry={reload} /><p><Link to="/">See all trends</Link></p></div>;
  if (!data || loading) return <div className="wrap page"><LoadingRows count={3} /></div>;
  const { collection, trends } = data;
  const share = (shared: boolean) =>
    run(async () => {
      await api(`/collections/${id}`, { method: "PATCH", body: { shared } });
      setData((now) => ({ ...now, collection: { ...now.collection, shared } }));
      if (!shared) toast("This collection is private again.");
      else toast((await copy(window.location.href)) ? "Link copied. Anyone with it can view this list." : "Anyone with this page’s address can now view the list.");
    });
  return (
    <div className="wrap page">
      <h1>{collection.name}</h1>
      {collection.mine ? (
        <div className="actions">
          <button type="button" className="button primary" disabled={busy} onClick={() => share(!collection.shared)}>{collection.shared ? "Make private" : "Share by link"}</button>
          <ConfirmButton disabled={busy} question="Delete this collection?" onConfirm={() => run(async () => {
            await api(`/collections/${id}`, { method: "DELETE" });
            navigate("/lists");
          })}>Delete</ConfirmButton>
        </div>
      ) : <p className="lead">A collection someone shared with you.</p>}
      {trends.length === 0 ? <div className="notice"><p>Nothing here yet.{collection.mine && " Open a trend and tick this collection."}</p><Link className="button" to="/">Find trends</Link></div> : (
        <ul className="rows">
          {trends.map((trend) => (
            <TrendRow key={trend.id} trend={trend} onChange={(next) => setData((now) => ({ ...now, trends: now.trends.map((item) => (item.id === next.id ? next : item)) }))}
              note={collection.mine && <button type="button" className="text-button" disabled={busy} onClick={() => run(async () => {
                await api(`/collections/${id}/trends/${trend.id}`, { method: "DELETE" });
                setData((now) => ({ ...now, trends: now.trends.filter((item) => item.id !== trend.id) }));
              })}>Remove from collection</button>} />
          ))}
        </ul>
      )}
    </div>
  );
}

function ConfirmButton({ children, question, onConfirm, disabled }: { children: ReactNode; question: string; onConfirm: () => void; disabled: boolean }) {
  const [asking, setAsking] = useState(false);
  if (!asking) return <button type="button" className="button" disabled={disabled} onClick={() => setAsking(true)}>{children}</button>;
  return (
    <span className="confirm" role="group" aria-label={question}>
      {question}
      <button type="button" className="button danger" autoFocus disabled={disabled} onClick={onConfirm}>Yes, delete</button>
      <button type="button" className="button" onClick={() => setAsking(false)}>Keep it</button>
    </span>
  );
}
