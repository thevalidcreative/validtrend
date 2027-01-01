import { config } from "../config.ts";
import type { Trend } from "../trends.ts";
import { escape, statusLabel } from "./text.ts";

export function rss(trends: Trend[], search: string) {
  const items = trends.map((trend) => {
    const link = config.publicUrl + trend.path;
    const facts = [
      statusLabel[trend.status],
      trend.score === null ? "not scored yet" : `score ${trend.score} of 100`,
      `source: ${trend.source.name}`,
      `updated ${trend.updated_at.toISOString().slice(0, 10)}`,
    ].join(" · ");
    return `<item><title>${escape(trend.title)}</title><link>${escape(link)}</link><guid isPermaLink="false">validtrend-${trend.id}</guid>` +
      `<pubDate>${trend.spotted_at.toUTCString()}</pubDate><category>${trend.type}</category>` +
      `<description>${escape(`${facts}${trend.description ? `. ${trend.description}` : ""}`)}</description></item>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
<title>ValidTrend</title><link>${escape(config.publicUrl)}</link>
<atom:link href="${escape(`${config.publicUrl}/feed.xml${search}`)}" rel="self" type="application/rss+xml"/>
<description>Trends for short-video creators, with sources.</description><language>en</language>
${items.join("\n")}
</channel></rss>`;
}
