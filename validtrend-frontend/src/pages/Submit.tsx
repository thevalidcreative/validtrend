import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api, ApiError, messageOf } from "../api.ts";
import { useMeta, useTitle } from "../hooks.tsx";
import { COUNTRIES, countryName, NICHES, PLATFORMS, TYPES } from "../labels.ts";

const EXAMPLES: Record<string, string> = {
  tiktok: "https://www.tiktok.com/@name/video/123", youtube: "https://www.youtube.com/shorts/abc123", instagram: "https://www.instagram.com/reel/abc123",
};

export function Submit() {
  useTitle("Add a trend");
  const meta = useMeta();
  const [sent, setSent] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (sent) heading.current?.focus();
  }, [sent]);

  return (
    <div className="wrap page narrow">
      {sent ? (
        <>
          <h1 ref={heading} tabIndex={-1}>Thanks, it is in the queue</h1>
          <p className="lead">A moderator checks every trend before it appears. That keeps spam off the board.</p>
          <div className="actions">
            <button type="button" className="button primary" onClick={() => setSent(false)}>Add another</button>
            <Link className="button" to="/">See all trends</Link>
          </div>
        </>
      ) : (
        <>
          <h1>Add a trend</h1>
          <p className="lead">Spotted something moving? Share it with a reason, and other creators can vote on it.</p>
          {meta && !meta.features.submissions ? (
            <div className="notice"><h2>Submissions are closed</h2><p>This site does not have a moderator yet, so nothing new can be accepted.</p></div>
          ) : <SubmitForm onSent={() => setSent(true)} />}
        </>
      )}
    </div>
  );
}

function SubmitForm({ onSent }: { onSent: () => void }) {
  const [type, setType] = useState("sound");
  const [platform, setPlatform] = useState("tiktok");
  const [countries, setCountries] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message: string; path?: string }>();
  const needsLink = type !== "topic" && type !== "format";

  const send = async (form: HTMLFormElement) => {
    const fields = Object.fromEntries(new FormData(form)) as Record<string, string>;
    setBusy(true);
    setError(undefined);
    try {
      await api("/trends", {
        method: "POST",
        body: { ...fields, countries, tags: fields.tags!.split(/[\s,]+/).filter(Boolean) },
      });
      onSent();
    } catch (problem) {
      const details = problem instanceof ApiError ? problem : undefined;
      setError({ message: messageOf(problem), path: details?.path });
      const field = details?.field && form.elements.namedItem(details.field.split(".")[0]!);
      if (field instanceof HTMLElement) field.focus();
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="form" onSubmit={(event) => { event.preventDefault(); void send(event.currentTarget); }}>
      <fieldset className="segments">
        <legend>What is it?</legend>
        {Object.entries(TYPES).map(([value, name]) => (
          <label key={value}><input type="radio" name="type" value={value} checked={type === value} onChange={() => setType(value)} /><span>{name}</span></label>
        ))}
      </fieldset>
      <fieldset className="segments">
        <legend>Where did you see it?</legend>
        {Object.entries(PLATFORMS).filter(([value]) => value !== "wikipedia").map(([value, name]) => (
          <label key={value}><input type="radio" name="platform" value={value} checked={platform === value} onChange={() => setPlatform(value)} /><span>{name}</span></label>
        ))}
      </fieldset>
      <label>Name of the trend<input name="title" required minLength={4} maxLength={100} placeholder="Kitchen clatter beat" /></label>
      <label>Link to an example{!needsLink && " (optional)"}<input name="url" type="url" required={needsLink} maxLength={500} placeholder={EXAMPLES[platform]} /></label>
      <label>Why is it worth trying?
        <textarea name="description" required minLength={10} maxLength={280} rows={3} placeholder="Who is using it, and what makes it work?" />
      </label>
      <label>Niche
        <select name="niche" required defaultValue=""><option value="" disabled>Choose one</option>{Object.entries(NICHES).map(([value, name]) => <option key={value} value={value}>{name}</option>)}</select>
      </label>
      <div className="field">
        <label htmlFor="country">Countries (optional, up to 5)</label>
        <select id="country" value="" disabled={countries.length >= 5} onChange={(event) => setCountries([...countries, event.target.value])}>
          <option value="">{countries.length ? "Add another" : "Worldwide, or choose a country"}</option>
          {Object.entries(COUNTRIES).filter(([code]) => !countries.includes(code)).map(([code, name]) => <option key={code} value={code}>{name}</option>)}
        </select>
        {countries.length > 0 && (
          <ul className="chips">{countries.map((code) => (
            <li key={code}><button type="button" onClick={() => setCountries(countries.filter((item) => item !== code))} aria-label={`Remove ${countryName(code)}`}>{countryName(code)} <span aria-hidden="true">×</span></button></li>
          ))}</ul>
        )}
      </div>
      <label>Tags (optional, up to 5)<input name="tags" maxLength={150} placeholder="cooking, asmr" /></label>
      {type === "sound" && (
        <label>Is it cleared for business accounts?
          <select name="commercial_use" defaultValue="unknown"><option value="unknown">I do not know</option><option value="yes">Yes, the app marks it for commercial use</option><option value="no">No</option></select>
        </label>
      )}
      <label>Your name or handle (optional)<input name="submitted_by" maxLength={40} autoComplete="nickname" /></label>
      <input className="trap" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      <p className="muted">Post real trends only. No adverts, no hateful or explicit content, and nothing that exposes a private person.</p>
      <p role="alert" className="error-text">{error?.message} {error?.path && <Link to={error.path}>Go to that trend</Link>}</p>
      <button className="button primary" disabled={busy}>{busy ? "Sending…" : "Send for review"}</button>
    </form>
  );
}
