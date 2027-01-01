import { useEffect, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { SITE_ROOT } from "../api.ts";
import { StatusTag } from "../components/Wave.tsx";
import { useMeta, useTitle } from "../hooks.tsx";
import { ago } from "../labels.ts";

function Page({ title, lead, children }: { title: string; lead: string; children: ReactNode }) {
  useTitle(title);
  const { hash } = useLocation();
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash]);
  return <div className="wrap page narrow prose"><h1>{title}</h1><p className="lead">{lead}</p>{children}</div>;
}

export function HowItWorks() {
  const meta = useMeta();
  const wikipedia = meta?.sources.wikipedia;
  const youtube = meta?.sources.youtube;
  return (
    <Page title="How it works" lead="Every trend shows its source, its age and how its score was made. Nothing is hidden behind a number.">
      <h2 id="sources">Where trends come from</h2>
      <h3>Creators</h3>
      <p>People add sounds, videos, hashtags, formats and topics with a link and a reason. A moderator checks each one before it appears.</p>
      <h3>Wikipedia reading</h3>
      <p>
        When many people suddenly look something up, its Wikipedia page gets far more readers than usual. ValidTrend reads the free
        {" "}<a href="https://doc.wikimedia.org/generated-data-platform/aqs/analytics-api/">Wikimedia pageviews data</a> (CC0) and adds topics that jump well above their own normal level.
        The countries shown are the ones where the page was among the most read. The chart counts readers worldwide.
        {wikipedia && (wikipedia.on ? ` ${wikipedia.last_success ? `Last read ${ago(wikipedia.last_success)}.` : "Not read yet."}` : " This source is switched off here.")}
      </p>
      <h3>YouTube’s chart</h3>
      <p>
        ValidTrend can list YouTube’s own most popular videos, which cover music, films and gaming. YouTube’s numbers are never used in a score.
        {youtube && (youtube.on ? ` ${youtube.last_success ? `Last read ${ago(youtube.last_success)}.` : "Not read yet."}` : " This source is switched off here.")}
      </p>
      <h3>Why there are no TikTok counts</h3>
      <p>
        TikTok does not allow automated collection of its data, so you will not find sound usage numbers here. For TikTok’s own figures, use its free{" "}
        <a href="https://ads.tiktok.com/business/creativecenter/">Creative Center</a>.
      </p>

      <h2 id="score">The score</h2>
      <p>A score runs from 0 to 100. Open any trend to see its points and the numbers behind them.</p>
      <ul>
        <li><strong>Interest, up to 40.</strong> For creators’ trends, “still hot” votes minus “played out” votes. For Wikipedia topics, readers on the latest day.</li>
        <li><strong>Speed, up to 40.</strong> The latest day compared with the usual day in the week before. No change gives 10 points, twice as much gives 20, and eight times gives all 40.</li>
        <li><strong>Freshness, up to 20.</strong> Starts at 20 and halves every 7 days.</li>
        <li><strong>Community, up to 10 either way.</strong> Only for Wikipedia topics, from your votes.</li>
      </ul>
      <p>Creators’ trends need at least 3 votes for a score. Scores are worked out again after every vote and every hour. The two kinds of trend measure interest differently, so compare like with like.</p>

      <h2 id="status">The stages</h2>
      <ul className="stages">
        <li><StatusTag status="new" /> Not enough history. Creators’ trends need 5 votes and one full day.</li>
        <li><StatusTag status="rising" /> At least half as much again as usual, and still climbing.</li>
        <li><StatusTag status="peaking" /> Well above usual, but no longer climbing.</li>
        <li><StatusTag status="steady" /> Close to its usual level.</li>
        <li><StatusTag status="fading" /> Under 60% of its best day in the last two weeks.</li>
      </ul>

      <h2 id="limits">What this cannot tell you</h2>
      <p>Votes come from visitors without accounts. Each browser gets one vote and each network gets five, which slows cheating but does not end it. Wikipedia interest shows curiosity, not that a topic works on video. Use the score as a hint, then look at the real posts.</p>
    </Page>
  );
}

export function Developers() {
  const origin = SITE_ROOT || window.location.origin;
  return (
    <Page title="RSS and API" lead="Free to read, with no key. The limit is 60 requests a minute.">
      <h2>RSS</h2>
      <p><a href={`${SITE_ROOT}/feed.xml`}>{origin}/feed.xml</a></p>
      <p>Add any filter to follow only what you need, for example <code>/feed.xml?niche=food&amp;country=NG</code>.</p>
      <h2>API</h2>
      <p><code>GET /api/v1/trends</code> lists trends. <code>GET /api/v1/trends/12</code> returns one, with its daily history.</p>
      <pre tabIndex={0}><code>{`curl "${origin}/api/v1/trends?status=rising&limit=5"`}</code></pre>
      <h3>Filters</h3>
      <div className="table-scroll" tabIndex={0} role="region" aria-label="Filters">
        <table>
          <thead><tr><th scope="col">Name</th><th scope="col">Values</th></tr></thead>
          <tbody>
            {[
              ["q", "Words in the title, description or tags"], ["type", "sound, video, hashtag, format, topic"], ["platform", "tiktok, youtube, instagram, wikipedia"],
              ["niche", "food, fashion, tech and so on"], ["country", "Two-letter code, such as NG"], ["status", "new, rising, peaking, steady, fading"],
              ["source", "community, wikipedia"], ["days", "First spotted in the last 1 to 365 days"], ["sort", "score, newest, votes"], ["page, limit", "Up to 50 a page"],
            ].map(([name, values]) => <tr key={name}><td><code>{name}</code></td><td>{values}</td></tr>)}
          </tbody>
        </table>
      </div>
      <h2>Using the data</h2>
      <p>Show each trend’s source and update time, which come with every item. Wikimedia data is CC0. Videos from YouTube’s chart are left out, because YouTube does not allow others to pass its data on.</p>
    </Page>
  );
}

export function Privacy() {
  const meta = useMeta();
  return (
    <Page title="Privacy" lead="No accounts, no adverts and no tracking scripts.">
      <h2>What is stored</h2>
      <ul>
        <li><strong>A cookie, once you vote, save, comment, report or add a trend.</strong> It holds a random number, so your votes and lists work. It lasts one year. Just looking around sets no cookie.</li>
        <li><strong>A scrambled form of your network address,</strong> kept with your votes, comments and reports to limit cheating. The address itself is not saved in the database.</li>
        <li><strong>What you post.</strong> Trends and comments are public, with the name you give.</li>
        <li><strong>Your email address,</strong> only if you sign up for the digest. Every digest has a link to stop it.</li>
        <li><strong>Your theme choice,</strong> in your browser only.</li>
      </ul>
      <h2>Removing it</h2>
      <p>You can delete your comments, lists and votes yourself. Clearing this site’s cookies cuts the link between you and your votes.</p>
      {meta?.features.youtube && (
        <>
          <h2>YouTube</h2>
          <p>This site uses YouTube API Services to list popular videos. No data about you is sent to or read from YouTube. See the <a href="https://www.youtube.com/t/terms">YouTube Terms of Service</a> and the <a href="https://policies.google.com/privacy">Google Privacy Policy</a>.</p>
        </>
      )}
    </Page>
  );
}

export function NotFound() {
  return <Page title="Page not found" lead="There is nothing at this address."><Link className="button" to="/">See all trends</Link></Page>;
}
