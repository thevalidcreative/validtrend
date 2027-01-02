# ValidTrend

A trend board for short-video creators. It shows whether a sound, video, hashtag, format or topic is **new, rising, peaking, steady or fading**, how its score was made, and where the data came from.

![The trend board on a computer, with trends placed along a curve](docs/screenshots/board-desktop.png)

| | | |
| :-: | :-: | :-: |
| ![The board on a phone](docs/screenshots/board-phone.png) | ![The list in the dark theme](docs/screenshots/rows-phone.png) | ![A trend page on a phone](docs/screenshots/trend-phone.png) |

The screenshots use demo data, which the app always labels.

## Where the data comes from

| Source | What it adds | Needs |
| :-- | :-- | :-- |
| Creators | Sounds, videos, hashtags, formats and topics, checked by a moderator | `ADMIN_PASSWORD` |
| [Wikimedia pageviews](https://doc.wikimedia.org/generated-data-platform/aqs/analytics-api/) (CC0) | Topics many people suddenly look up, read twice a day | Nothing |
| YouTube's most popular chart | Music, film and gaming videos | A free `YOUTUBE_API_KEY` |

**There are no TikTok usage counts.** TikTok's terms forbid automated collection, so ValidTrend does not do it. [docs/ROADMAP.md](docs/ROADMAP.md) has the full comparison and the reasons.

## Features

- A score from 0 to 100 with every part explained, recalculated after each vote and every hour
- Trend pages with a daily chart, a stage, idea prompts and a business-use note for sounds
- Voting ("still hot" or "played out"), comments, reports, and automatic hiding of comments reported from three networks
- Search, and filters for type, niche, country, platform, stage and date
- A watchlist that shows what moved since you saved it, and collections you can share by link. No account needed: they belong to the browser.
- Submissions with a review queue and an admin area at `/admin`
- RSS, a free read-only API, and share cards with link previews
- A Friday email digest with confirmation and one-click unsubscribe. Off until email is set up.
- Light and dark themes, keyboard access, and a layout made for phones first

## Run it on your computer

You need Node.js 22.18 or newer and PostgreSQL 14 or newer.

```bash
git clone https://github.com/thevalidcreative/validtrend.git
cd validtrend
createdb validtrend

cd validtrend-backend
npm install
cp .env.example .env      # set DATABASE_URL and ADMIN_PASSWORD
npm run seed:demo         # optional, adds labelled demo data
npm run dev               # http://localhost:5000, creates the tables itself

# in a second terminal
cd validtrend-frontend
npm install
npm run dev               # http://localhost:5173
```

Remove the demo data with `npm run seed:demo -- --remove`.

## Commands

In `validtrend-backend`:

| Command | What it does |
| :-- | :-- |
| `npm start` | Starts the server, updates the database and runs the scheduled jobs |
| `npm run migrate` | Only updates the database |
| `npm run import` | Reads every switched-on source now. Add `-- wikipedia` or `-- youtube` for one. |
| `npm run digest` | Sends this week's digest now, to people who have not had it |

Both folders have `npm run lint`, `npm run typecheck` and `npm test`. Backend tests need a PostgreSQL user that may create databases. They wipe only the databases named in `TEST_DATABASE_URL` (default `postgres://vt:vt@127.0.0.1:5432/validtrend_test`) and the same name ending in `_upgrade`.

Browser tests, after building the frontend and creating an empty `validtrend_e2e` database:

```bash
cd e2e
npm install
npx playwright install chromium
npm test
```

## Put it online

One Node.js service does everything: the API, the built frontend and the scheduled jobs. It must run all the time, so choose a host for long-running servers rather than serverless functions.

1. Create a PostgreSQL database.
2. Build command: `cd validtrend-frontend && npm ci --include=dev && npm run build && cd ../validtrend-backend && npm ci --omit=dev`
3. Start command: `cd validtrend-backend && npm start`
4. Set these variables:

| Variable | Value |
| :-- | :-- |
| `NODE_ENV` | `production` |
| `DATABASE_URL` | The database address. Add `DB_SSL=true` if your host needs SSL. |
| `PUBLIC_URL` | The full address of the site, with `https://` |
| `SESSION_SECRET` | 32 or more random characters: `openssl rand -hex 32` |
| `ADMIN_PASSWORD` | A long password. Without it, submissions and comments stay closed. |
| `TRUST_PROXY` | `1` on most hosts. Without it, all visitors look like one network and share its limits. |

The health check address is `/healthz`. Every other setting is explained in [`validtrend-backend/.env.example`](validtrend-backend/.env.example).

**Upgrading from version 1.** The same `DB_*` variables and `node index.js` still work. Migrations run at start-up and only add to the database. Make a backup first. Old entries without a valid link or type move to the review queue, and old subscribers get no email until they confirm.

## RSS and API

- `GET /feed.xml`, with any filter, such as `?niche=food&country=NG`
- `GET /api/v1/trends?status=rising&limit=5`
- `GET /api/v1/trends/12`

The limit is 60 requests a minute. Demo data and YouTube chart items are left out. The `/developers` page lists every filter.

## Known limits

- Votes have no accounts behind them. Each browser gets one vote and each network five, which slows cheating but does not stop it.
- Wikipedia shows what people are curious about, not what works on video.
- Clearing cookies loses a watchlist.
- Rate limits are kept in memory, so run one server, or put a shared limit in front of several.
- The interface is in English only.

## Licence

No licence has been chosen yet: the `LICENSE` file is empty. Until there is one, all rights are reserved.

The bundled Archivo font is under the [SIL Open Font License](validtrend-backend/assets/Archivo-OFL.txt).

## Author

Made by The Valid Creative.

- This project: [validtrend.thevalidcreative.com](https://validtrend.thevalidcreative.com)
- Portfolio: [thevalidcreative.com](https://www.thevalidcreative.com)
- GitHub: [thevalidcreative](https://github.com/thevalidcreative)
- LinkedIn: [thevalidcreative](https://www.linkedin.com/in/thevalidcreative)
- X: [yovalidcreative](https://x.com/yovalidcreative)
