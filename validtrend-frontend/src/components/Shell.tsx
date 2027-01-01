import { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { Activity, Bookmark, CircleHelp, Moon, Plus, Rss, Sun } from "lucide-react";
import { api, messageOf, SITE_ROOT } from "../api.ts";
import { useMeta } from "../hooks.tsx";
import { ago } from "../labels.ts";

const LINKS = [
  { to: "/", label: "Trends", icon: Activity },
  { to: "/lists", label: "My lists", icon: Bookmark },
  { to: "/how-it-works", label: "How it works", icon: CircleHelp },
  { to: "/submit", label: "Add a trend", icon: Plus },
];

export function Header() {
  return (
    <header className="header">
      <div className="wrap header-row">
        <Link to="/" className="brand">
          <img src="/icon.png" alt="" width="36" height="36" />
          ValidTrend
        </Link>
        <nav aria-label="Main" className="desktop-nav">
          {LINKS.map(({ to, label }) => (
            <NavLink key={to} to={to} end className={to === "/submit" ? "button primary" : "nav-link"}>{label}</NavLink>
          ))}
        </nav>
        <ThemeButton />
      </div>
    </header>
  );
}

/** Thumb-reach navigation on phones. */
export function TabBar() {
  return (
    <nav aria-label="Main" className="tab-bar">
      {LINKS.map(({ to, label, icon: Icon }) => (
        <NavLink key={to} to={to} end>
          <Icon aria-hidden size={22} />
          {label}
        </NavLink>
      ))}
    </nav>
  );
}

function ThemeButton() {
  const [dark, setDark] = useState(document.documentElement.dataset.theme === "dark");
  const change = () => {
    const theme = dark ? "light" : "dark";
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("theme", theme);
    } catch {
      // The choice still works for this visit.
    }
    setDark(!dark);
  };
  return (
    <button type="button" className="icon-button" onClick={change} aria-label={dark ? "Use light theme" : "Use dark theme"}>
      {dark ? <Sun aria-hidden size={20} /> : <Moon aria-hidden size={20} />}
    </button>
  );
}

export function Footer() {
  const meta = useMeta();
  const wikipedia = meta?.sources.wikipedia;
  return (
    <footer className="footer">
      <div className="wrap footer-grid">
        {meta?.features.email ? <DigestForm /> : (
          <section>
            <h2>Follow along</h2>
            <p>New trends arrive in the RSS feed as soon as they are added.</p>
            <a className="button" href={`${SITE_ROOT}/feed.xml`}><Rss aria-hidden size={18} /> Open the RSS feed</a>
          </section>
        )}
        <nav aria-label="More">
          <Link to="/how-it-works">Scores and sources</Link>
          <Link to="/developers">RSS and API</Link>
          <Link to="/privacy">Privacy</Link>
          <Link to="/admin">Moderators</Link>
          <a href="https://github.com/thevalidcreative/validtrend">Source code</a>
        </nav>
        <p className="footer-note">
          {wikipedia?.on && (wikipedia.last_success ? `Wikipedia topics were last read ${ago(wikipedia.last_success)}. ` : "Wikipedia topics have not been read yet. ")}
          ValidTrend is independent. It is not connected to TikTok, YouTube, Instagram or Wikimedia.
        </p>
      </div>
    </footer>
  );
}

function DigestForm() {
  const [state, setState] = useState<{ busy?: boolean; done?: string; error?: string }>({});
  const submit = async (form: FormData) => {
    setState({ busy: true });
    try {
      const { message } = await api<{ message: string }>("/subscribe", { method: "POST", body: Object.fromEntries(form) });
      setState({ done: message });
    } catch (error) {
      setState({ error: messageOf(error) });
    }
  };
  return (
    <section>
      <h2>Friday digest</h2>
      <p>The week’s top trends in one email. Leave with one click.</p>
      {state.done ? <p role="status"><strong>{state.done}</strong></p> : (
        <form className="inline-form" onSubmit={(event) => { event.preventDefault(); void submit(new FormData(event.currentTarget)); }}>
          <label className="sr-only" htmlFor="digest-email">Email address</label>
          <input id="digest-email" name="email" type="email" required autoComplete="email" placeholder="you@example.com" aria-describedby="digest-error" />
          <input className="trap" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
          <button className="button" disabled={state.busy}>{state.busy ? "Sending…" : "Sign up"}</button>
          <p id="digest-error" role="alert" className="error-text">{state.error}</p>
        </form>
      )}
    </section>
  );
}
