import { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { config } from "../config.ts";

const ID_COOKIE = "vt_id";
const ADMIN_COOKIE = "vt_admin";
const YEAR = 365 * 24 * 60 * 60 * 1000;
const ADMIN_SESSION = 12 * 60 * 60 * 1000;

export const sign = (purpose: string, value: string) =>
  createHmac("sha256", config.sessionSecret).update(`${purpose}:${value}`).digest("base64url");

export function sameText(a: string, b: string) {
  const digest = (text: string) => createHash("sha256").update(text).digest();
  return timingSafeEqual(digest(a), digest(b));
}

function readSigned(req: Request, name: string) {
  for (const pair of (req.headers.cookie ?? "").split(";")) {
    const [key, ...rest] = pair.trim().split("=");
    if (key !== name) continue;
    const [value, signature] = rest.join("=").split("~");
    if (value && signature && sameText(signature, sign(name, value))) return value;
  }
  return null;
}

const cookieOptions = () => ({
  httpOnly: true,
  // A separate frontend address needs cross-site cookies, which need HTTPS.
  sameSite: config.allowedOrigins.length ? ("none" as const) : ("lax" as const),
  secure: config.allowedOrigins.length > 0 || config.publicUrl.startsWith("https:"),
  path: "/",
});

/** The visitor's id if they already have one. Browsing never creates it. */
export const visitorId = (req: Request) => readSigned(req, ID_COOKIE);

/** The visitor's id, creating and remembering one on their first action. */
export function ensureVisitor(req: Request, res: Response) {
  const existing = visitorId(req);
  if (existing) return existing;
  const id = randomUUID();
  res.cookie(ID_COOKIE, `${id}~${sign(ID_COOKIE, id)}`, { ...cookieOptions(), maxAge: YEAR, encode: String });
  return id;
}

/** One home usually owns a whole IPv6 /64, so those addresses count as one network. */
export function networkOf(ip: string) {
  const address = ip.replace(/^::ffff:(?=\d+\.)/i, "");
  if (!address.includes(":")) return address;
  const [head = "", tail = ""] = address.split("%")[0]!.split("::");
  const left = head.split(":").filter(Boolean);
  const right = tail.split(":").filter(Boolean);
  const full = [...left, ...Array<string>(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right];
  return full.slice(0, 4).map((part) => parseInt(part, 16).toString(16)).join(":");
}

/** Lets us limit votes per network without storing anyone's address. */
export const ipHash = (req: Request) => sign("ip", networkOf(req.ip ?? "unknown")).slice(0, 22);

export function startAdminSession(res: Response) {
  const value = `${Date.now() + ADMIN_SESSION}.${randomBytes(8).toString("hex")}`;
  res.cookie(ADMIN_COOKIE, `${value}~${sign(adminPurpose(), value)}`, {
    ...cookieOptions(),
    maxAge: ADMIN_SESSION,
    encode: String,
  });
}
// Including the password means changing it signs every admin out.
const adminPurpose = () => `${ADMIN_COOKIE}:${config.adminPassword}`;

export const endAdminSession = (res: Response) => res.clearCookie(ADMIN_COOKIE, cookieOptions());

export function isAdmin(req: Request) {
  if (!config.adminPassword) return false;
  const match = (req.headers.cookie ?? "").match(/(?:^|;\s*)vt_admin=([^;~]+)~([^;]+)/);
  if (!match || !sameText(match[2]!, sign(adminPurpose(), match[1]!))) return false;
  return Number(match[1]!.split(".")[0]) > Date.now();
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (isAdmin(req)) return next();
  res.status(401).json({ error: "Sign in as an admin first." });
}
