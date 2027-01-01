import { fileURLToPath } from "node:url";
import { renderAsync } from "@resvg/resvg-js";
import { config } from "../config.ts";
import type { Trend } from "../trends.ts";
import { escape, statusLabel } from "./text.ts";

const FONTS = ["Archivo-Regular.ttf", "ArchivoExpanded-ExtraBold.ttf"].map((file) =>
  fileURLToPath(new URL(`../../assets/${file}`, import.meta.url)),
);
const COLOURS = { new: "#8a5cf6", rising: "#1a9bff", peaking: "#ff2447", steady: "#3fae7c", fading: "#8b93a7" };

export function wrap(text: string, width: number, maxLines: number) {
  const lines: string[] = [];
  let line = "";
  // Very long words are cut so they cannot run off the card.
  for (const word of text.split(/\s+/).flatMap((part) => part.match(new RegExp(`.{1,${width}}`, "gu")) ?? [])) {
    if (line && line.length + word.length + 1 > width) {
      lines.push(line);
      line = word;
    } else {
      line = line ? `${line} ${word}` : word;
    }
  }
  if (line) lines.push(line);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  kept[maxLines - 1] = `${kept[maxLines - 1]!.slice(0, width - 1).trimEnd()}…`;
  return kept;
}

export function cardSvg(trend: Trend) {
  const colour = COLOURS[trend.status];
  const big = trend.title.length <= 34;
  const size = big ? 76 : 56;
  const lines = wrap(trend.title, big ? 19 : 26, 3);
  const spark = trend.spark.length > 1 ? trend.spark : [0, 0];
  const top = Math.max(...spark, 1);
  const points = spark.map((value, i) => [70 + (i * 1060) / (spark.length - 1), 500 - (value / top) * 120] as const);
  const path = points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const end = points.at(-1)!;
  const updated = trend.updated_at.toISOString().slice(0, 10);
  const label = `${statusLabel[trend.status]}${trend.score === null ? "" : ` · ${trend.score} of 100`}${trend.is_demo ? " · DEMO DATA" : ""}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<rect width="1200" height="630" fill="#0c1230"/>
<path d="${path} L1130 630 L70 630 Z" fill="${colour}" opacity=".14"/>
<path d="${path}" fill="none" stroke="${colour}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/>
<circle cx="${end[0]}" cy="${end[1]}" r="13" fill="${colour}" stroke="#0c1230" stroke-width="5"/>
<text x="70" y="92" font-family="Archivo" font-size="30" fill="${colour}">${escape(label)}</text>
${lines.map((line, i) => `<text x="70" y="${178 + i * size * 1.06}" font-family="Archivo Expanded ExtraBold" font-weight="800" font-size="${size}" fill="#fff">${escape(line)}</text>`).join("")}
<text x="70" y="588" font-family="Archivo" font-size="24" fill="#c3cae0">Source: ${escape(trend.source.name)}, updated ${updated}</text>
<text x="1130" y="588" text-anchor="end" font-family="Archivo" font-size="24" fill="#c3cae0">${escape(new URL(config.publicUrl).host)}</text>
</svg>`;
}

export async function cardPng(trend: Trend) {
  const image = await renderAsync(cardSvg(trend), {
    font: { fontFiles: FONTS, loadSystemFonts: true, defaultFontFamily: "Archivo" },
  });
  return image.asPng();
}
