import type { PLATFORMS } from "../constants.ts";

type Platform = (typeof PLATFORMS)[number];

const HOSTS: Record<Platform, string[]> = {
  tiktok: ["tiktok.com"],
  youtube: ["youtube.com", "youtu.be"],
  instagram: ["instagram.com"],
};

/**
 * Checks that a link really belongs to the platform and removes tracking
 * parts, so the same video shared twice is recognised as a duplicate.
 */
export function canonicalUrl(platform: Platform, input: string): string | null {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }
  if (!/^https?:$/.test(url.protocol) || url.username || url.password || url.port) return null;
  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  const match = HOSTS[platform].some((allowed) => host === allowed || host.endsWith(`.${allowed}`));
  if (!match || url.pathname === "/") return null;

  if (platform === "youtube") {
    const id = host.endsWith("youtu.be")
      ? url.pathname.split("/")[1]
      : (url.searchParams.get("v") ?? url.pathname.match(/^\/shorts\/([\w-]+)/)?.[1]);
    if (id && /^[\w-]{6,20}$/.test(id)) {
      return url.pathname.startsWith("/shorts/")
        ? `https://www.youtube.com/shorts/${id}`
        : `https://www.youtube.com/watch?v=${id}`;
    }
  }
  // Short links such as vm.tiktok.com keep their host: it is part of the address.
  const cleanHost = host.replace(/^(www|m)\./, "www.");
  const finalHost = HOSTS[platform].includes(cleanHost) ? `www.${cleanHost}` : cleanHost;
  return `https://${finalHost}${url.pathname.replace(/\/+$/, "")}`;
}

/** Two links with the same key are the same post. */
export const urlKey = (canonical: string) =>
  canonical.replace("youtube.com/shorts/", "youtube.com/watch?v=").replace(/^https:\/\//, "");

/** Old rows may hold anything, so only web links ever leave the API. */
export const safeUrl = (url: string | null) => (url && /^https?:\/\//i.test(url) ? url : null);

export const hasLink = (text: string) => /(https?:\/\/|www\.|\b[\w-]+\.(com|net|org|io|co|me|ly|shop|xyz|ru|info|link)\b)/i.test(text);
