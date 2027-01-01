import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { api, messageOf } from "../api.ts";
import { useTitle } from "../hooks.tsx";
import { NotFound } from "./Info.tsx";

const TEXT = {
  confirm: { title: "Confirm your digest", lead: "One press and the week’s top trends arrive every Friday.", button: "Yes, sign me up", done: "You are signed up. The next digest comes on Friday." },
  unsubscribe: { title: "Stop the digest", lead: "You will get no more emails from ValidTrend.", button: "Stop these emails", done: "Done. You will get no more emails." },
};

/** Email links land here. A button is needed because mail scanners open every link. */
export function DigestLink() {
  const { action } = useParams();
  const [params] = useSearchParams();
  const [state, setState] = useState<{ busy?: boolean; done?: boolean; error?: string }>({});
  const text = action === "confirm" || action === "unsubscribe" ? TEXT[action] : null;
  useTitle(text?.title ?? "Page not found");
  if (!text) return <NotFound />;
  const go = async () => {
    setState({ busy: true });
    try {
      await api(action === "confirm" ? "/subscribe/confirm" : `/unsubscribe?${params}`, { method: "POST", body: action === "confirm" ? { token: params.get("token") ?? undefined } : {} });
      setState({ done: true });
    } catch (error) {
      setState({ error: messageOf(error) });
    }
  };
  return (
    <div className="wrap page narrow">
      <h1>{text.title}</h1>
      <div role="status">{state.done && <p className="lead">{text.done}</p>}</div>
      {state.done ? <Link className="button" to="/">See all trends</Link> : (
        <>
          <p className="lead">{text.lead}</p>
          <p role="alert" className="error-text">{state.error}</p>
          <button type="button" className="button primary" disabled={state.busy} onClick={go}>{state.busy ? "One moment…" : text.button}</button>
        </>
      )}
    </div>
  );
}
