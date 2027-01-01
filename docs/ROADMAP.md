# ValidTrend roadmap

Written January 2027, before the version 2 work started. It records what was wrong, where trend data can lawfully come from, how ValidTrend compares with other tools, and what was chosen and why. "Status" in the feature table is kept up to date.

## 1. What was wrong with version 1

Each item was seen by running the old code against an empty PostgreSQL 16 database, or by reading it.

### Broken
| Problem | Evidence |
| :-- | :-- |
| A fresh install did not work. Nothing created the tables. | `GET /api/trends` returned 500, `relation "trends" does not exist`. `models/index.js` had to be run by hand, and the README did not say so. |
| Subscribing twice crashed the request. | `res.sendStatus({ error })` threw `Invalid status code` and sent the visitor a stack trace. |
| Subscribing with no body crashed the request. | `Cannot destructure property 'email' of 'req.body'`. |
| Sending tags as text returned a 500. | No input checks. |
| Lint failed with 10 errors. | `npm run lint` |
| The email box kept its text after subscribing. | The input was not controlled. |

### Insecure
| Problem | Evidence |
| :-- | :-- |
| Stored script links. | The API accepted `javascript:alert(1)` as a URL, and the card rendered it as a link. |
| No validation on the server. | It saved type `banana`, seven tags and the email `not-an-email`. |
| No spam control. | 30 identical posts in a row were all published. |
| Stack traces and file paths shown to visitors. | Default Express error page. |
| HTML injection in the (unused) notification email. | `trend.title` was put into HTML unescaped. |
| Known vulnerabilities. | `npm audit`: 18 in the backend (2 critical), 25 in the frontend (3 critical). |

### Promised but missing
| Claim | Reality |
| :-- | :-- |
| "Real-time updates" | Pages loaded once. There was no live update of any kind. |
| "Weekly digest every Friday" | Addresses were stored and nothing was ever sent. `node-cron` was never used. |
| "Join 1,000+ creators", "1,280 trends", "7,200 daily visits" | Typed into the page by hand. |
| "Auto-verified", "no bots, no spam", "IP-banned" | No such code. |
| "Global & niche filters" | No filters. |
| `.env.example` | Did not exist. |
| TikTok data | There was none. `puppeteer` was installed but never used, so there was **no scraper to remove**, only an unused dependency. |

## 2. Where trend data comes from

This is the decision everything else rests on.

| Source | What it offers | Terms and cost | Decision |
| :-- | :-- | :-- | :-- |
| **Community submissions** | Sounds, videos, hashtags, formats and topics with a human reason attached | Ours. People post a link and their own words. | **Use. Primary source.** |
| **Wikimedia pageviews API** | The most-read Wikipedia articles per country per day, and daily history per article | [Free, no key, CC0](https://doc.wikimedia.org/generated-data-platform/aqs/analytics-api/documentation/access-policy.html). Needs an identifying `User-Agent` and polite, one-at-a-time requests. | **Use. Automatic source for topics.** |
| **YouTube Data API** `chart=mostPopular` | Popular videos per country | Free key, [1 unit per call out of 10,000 a day](https://developers.google.com/youtube/v3/determine_quota_cost). Since 21 July 2025 it [covers only the Music, Movies and Gaming charts](https://developers.google.com/youtube/data/revision_history). [Statistics may not be kept over 30 days, and API data may not be used to make new metrics](https://developers.google.com/youtube/terms/derived-metrics-policy) without an audit. | **Use, off until a key is set.** Shown as YouTube's own chart. Never scored from YouTube numbers, deleted once stale, left out of our API and RSS. |
| YouTube Shorts trends | None | No official Shorts chart was found in the API documentation. | Not offered. People can submit Shorts links. |
| TikTok Creative Center | Top hashtags, songs, creators and videos | [Free to view](https://ads.tiktok.com/help/article/how-to-use-trends), but no public API was found. | **Do not collect.** Link to it. |
| Scraping TikTok | Everything | [Forbidden](https://www.tiktok.com/legal/page/us/terms-of-service/en): the US terms bar extracting data "using any automated system or software" without written approval. | **Rejected.** |
| TikTok Research API | Public video data | [For approved not-for-profit researchers](https://developers.tiktok.com/products/research-api), independent of commercial interests. | Not eligible. |
| Google Trends API | Search interest over five years | [Alpha, by application](https://developers.google.com/search/apis/trends). | Revisit when open. |
| Google Trends "Trending now" RSS | Current searches | [An export option on the page](https://support.google.com/trends/answer/3076011?hl=en). We found no clear permission to republish it. | Not used. |
| Paid resellers of TikTok data | Sound and hashtag counts | Paid, and the origin of the data is usually scraping. | Rejected. |

**What this means for the product.** ValidTrend does not have TikTok's usage counts and does not pretend to. It offers two honest signals: what people are suddenly looking up (Wikimedia), and what creators say is moving (submissions and votes). Every item names its source and the time it was last updated.

Wikipedia reading is a *topic* signal. It is good for "what is everyone suddenly curious about?" and useless for "which sound is hot?". Sounds and formats depend on the community.

**Limits of this research.** The network here could not open these sites directly, so the terms above were read through search results limited to the official domains. Re-read the linked pages before any commercial launch.

## 3. How others compare

| Tool | Good at | Weak spots | Price |
| :-- | :-- | :-- | :-- |
| [TikTok Creative Center](https://ads.tiktok.com/help/article/creative-center) | First-party data by region and industry | TikTok only. [Hashtag search was cut back in 2024](https://www.socialmediatoday.com/news/tiktok-implements-new-restrictions-on-hashtag-search-in-its-creative-center/703956/). Songs exclude user-made sounds. | Free |
| [Tokchart](https://www.g2.com/products/tokchart/reviews) | Sound charts | The one G2 review notes weak search. Country charts are on [higher plans](https://www.redlist.com/tokchart-alternatives). | Listings disagree: from about $15 a month |
| [TrendTok](https://apps.apple.com/us/app/trendtok-analytics-tracker/id1550778062?see-all=reviews&platform=iphone) | Sounds by niche on iPhone | [Reviews](https://justuseapp.com/en/app/1550778062/trendtok-analytics/reviews) complain of a locked free tier, charges after cancelling, and no way to check the analysis | Weekly or yearly subscription |
| [Exploding Topics](https://explodingtopics.com/blog/exploding-topics-pro-vs-free) | Long-term topics, history charts | Not made for short video. Useful parts are paid. | Free plan, then from about $39 a month |
| [Google Trends](https://blog.google/products-and-platforms/products/search/google-trends-trending-now-update/) | Search data, refreshed about every 10 minutes | No creator context, votes or sounds | Free |

What creators ask for, from [Shopify](https://shopify.com/blog/tiktok-trends), [SocialPilot](https://www.socialpilot.co/blog/tiktok-trends) and app reviews (mostly vendors, so read with care):
1. **Timing.** Is this early, at its peak, or already over?
2. **Fit.** Show me my niche and my country.
3. **Trust.** Show how the number was made.
4. **Permission.** Can a business account use this sound?
5. **No surprise paywall.**

## 4. What was chosen, in order

| # | Feature | Why | Status |
| :-- | :-- | :-- | :-- |
| 1 | Trend score with a visible breakdown | Trust is the loudest complaint about rivals | Done |
| 2 | Status (new, rising, peaking, steady, fading) and trend pages with a history chart | Timing is the main need | Done |
| 3 | Automatic topics from Wikimedia | An empty board is useless, and this is lawful and free | Done |
| 4 | Voting: "still hot" or "played out" | Gives sounds and formats a signal we may lawfully use | Done |
| 5 | Search and filters by niche, country, platform, type, status and date | Fit | Done |
| 6 | Submissions with review, and an admin area | Nothing public without a human check | Done |
| 7 | Comments, reporting and automatic hiding | Context from creators, kept safe | Done |
| 8 | Watchlist and shareable collections, with no account | Planning, without another sign-up | Done |
| 9 | Idea prompts for each trend | Turns a trend into a post | Done |
| 10 | Commercial-use note on sounds | Business accounts risk takedowns | Done |
| 11 | RSS and a public read-only API | Cheap to add, and rivals charge for it | Done |
| 12 | Share cards | Every share brings people back | Done |
| 13 | Weekly digest with confirmation and one-click unsubscribe | Promised in version 1, never built | Done, off until email is set up |
| 14 | YouTube charts | More than one platform | Done, off until a key is set |

### Later
- **Accounts**, so a watchlist follows someone between devices. Needs working email first.
- **Google Trends API** when it leaves alpha.
- **Alerts** when a saved trend changes status.
- **Translations.** The interface is English only.

## 5. Technical choices

- **TypeScript.** The API and the interface now share many fields (score parts, sources, filters), and version 1's bugs were mostly unchecked shapes. Nearly every file was being rewritten, so moving cost little. The backend runs `.ts` files directly on Node 22.18+, with no build step, and `node index.js` still works.
- **PostgreSQL stays**, with numbered SQL migrations that only add things. Old trends and subscribers are kept.
- **Removed:** puppeteer, axios, framer-motion and Tailwind. None was needed, and the page became smaller.
- **No accounts.** A signed cookie remembers votes and lists. Limits per network make vote stuffing harder, not impossible.
