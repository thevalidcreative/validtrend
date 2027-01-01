import { setTimeout as wait } from "node:timers/promises";
import { config } from "../config.ts";

export class HttpError extends Error {
  status: number;
  constructor(status: number, host: string) {
    super(`${host} answered with status ${status}`);
    this.status = status;
  }
}

// Wikimedia asks every client to say who it is. The site address is the contact.
const agent = () =>
  `ValidTrend/2.0${config.publicUrl.startsWith("https:") ? ` (+${config.publicUrl})` : " (self-hosted trend board)"}`;

/** Fetches JSON with a time limit, trying once more if the server is busy. */
export async function getJson(url: string): Promise<unknown> {
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(url, {
      headers: { accept: "application/json", "user-agent": agent() },
      signal: AbortSignal.timeout(15_000),
    });
    if (response.ok) return response.json();
    await response.body?.cancel();
    const busy = response.status === 429 || response.status >= 500;
    // The address may hold an API key, so only the host goes into the error.
    if (!busy || attempt === 2) throw new HttpError(response.status, new URL(url).host);
    await wait(config.production ? 5000 : 10);
  }
}
