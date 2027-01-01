import type { NextFunction, Request, Response } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { config } from "../config.ts";

export class Problem extends Error {
  status: number;
  extra: Record<string, unknown>;
  constructor(status: number, message: string, extra: Record<string, unknown> = {}) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

/** Checks input and answers with the first problem in plain words. */
export function parse<T extends z.ZodType>(schema: T, input: unknown): z.infer<T> {
  const result = schema.safeParse(input ?? {});
  if (result.success) return result.data;
  const issue = result.error.issues[0]!;
  throw new Problem(400, issue.message, { field: issue.path.join(".") || undefined });
}

/** Reads ids such as "12" and "12-some-title". */
export function idOf(value: unknown) {
  const id = Number(/^(\d{1,9})(?:-|$)/.exec(String(value))?.[1]);
  if (!id) throw new Problem(404, "We could not find that.");
  return id;
}

export const limit = (max: number, minutes: number, message: string) =>
  rateLimit({
    windowMs: minutes * 60_000,
    limit: Math.ceil(max * config.rateLimitScale),
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: message },
  });

/** Stops other websites from sending actions in a visitor's name. */
export function sameOrigin(req: Request, _res: Response, next: NextFunction) {
  const origin = req.headers.origin;
  if (["GET", "HEAD", "OPTIONS"].includes(req.method) || !origin) return next();
  const host = URL.canParse(origin) ? new URL(origin).host : "";
  const allowed = host === req.headers.host || origin === config.publicUrl || config.allowedOrigins.includes(origin);
  next(allowed ? undefined : new Problem(403, "This action must come from the ValidTrend site."));
}

const clean = (text: string) => text.replace(/[\p{Cc}\u202a-\u202e\u2066-\u2069]+/gu, " ").replace(/\s+/g, " ").trim();
export const line = (name: string, min: number, max: number) =>
  z.string({ error: `${name} is required.` })
    .max(max * 4, `${name} can be at most ${max} characters.`)
    .transform(clean)
    .pipe(z.string().min(min, min > 1 ? `${name} needs at least ${min} characters.` : `${name} is required.`).max(max, `${name} can be at most ${max} characters.`));
