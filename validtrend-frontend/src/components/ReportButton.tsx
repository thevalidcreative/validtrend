import { useId, useRef, useState, type ReactNode } from "react";
import { api, messageOf } from "../api.ts";
import { useToast } from "../hooks.tsx";

const REASONS = ["Spam or advertising", "Hateful or harmful", "Wrong or misleading", "Broken link", "Breaks copyright"];

export function ReportButton({ path, what, children }: { path: string; what: string; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const title = useId();
  const toast = useToast();
  const send = async (reason: FormDataEntryValue | null) => {
    setBusy(true);
    setError("");
    try {
      await api(path, { method: "POST", body: { reason } });
      dialog.current?.close();
      toast("Thanks. A moderator will look at it.");
    } catch (problem) {
      setError(messageOf(problem));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <button type="button" className="text-button" onClick={() => dialog.current?.showModal()}>{children}</button>
      <dialog ref={dialog} aria-labelledby={title}>
        <h2 id={title}>Report this {what}</h2>
        <form onSubmit={(event) => { event.preventDefault(); void send(new FormData(event.currentTarget).get("reason")); }}>
          <fieldset>
            <legend>What is wrong with it?</legend>
            {REASONS.map((reason, i) => <label key={reason} className="check"><input type="radio" name="reason" value={reason} defaultChecked={i === 0} /> {reason}</label>)}
          </fieldset>
          <p role="alert" className="error-text">{error}</p>
          <div className="actions">
            <button className="button primary" disabled={busy}>{busy ? "Sending…" : "Send report"}</button>
            <button type="button" className="button" onClick={() => dialog.current?.close()}>Cancel</button>
          </div>
        </form>
      </dialog>
    </>
  );
}
