import express, { Router } from "express";
import { z } from "zod";
import { features } from "../config.ts";
import { confirmSubscription, startSubscription, unsubscribe } from "../lib/mail.ts";
import { limit, parse, Problem } from "./http.ts";

export const digest = Router();
const few = limit(8, 60, "Too many tries. Wait an hour and try again.");

digest.post("/subscribe", few, async (req, res) => {
  const input = parse(z.object({
    email: z.string({ error: "Enter your email address." }).trim().toLowerCase().max(254).pipe(z.email("That email address does not look right.")),
    website: z.string().optional(),
  }), req.body);
  if (!features.email) throw new Problem(503, "The email digest is not switched on yet. Follow the RSS feed instead.");
  if (!input.website) {
    try {
      await startSubscription(input.email);
    } catch (error) {
      console.error("Confirmation email failed:", error instanceof Error ? error.message : error);
      throw new Problem(502, "We could not send the confirmation email. Try again in a few minutes.");
    }
  }
  // The same answer for known and unknown addresses, so nobody can check who is signed up.
  res.status(202).json({ message: "Check your inbox. Press the button in our email to finish." });
});

digest.post("/subscribe/confirm", limit(30, 60, "Too many tries. Wait an hour and try again."), async (req, res) => {
  const { token } = parse(z.object({ token: z.string({ error: "This link is not complete." }).min(10).max(100) }), req.body);
  if (!(await confirmSubscription(token))) throw new Problem(400, "This link has expired or was already used. Sign up again to get a new one.");
  res.json({ ok: true });
});

// Mail apps call this address directly for one-click unsubscribe, sending a form.
digest.post("/unsubscribe", express.urlencoded({ extended: false, limit: "2kb" }), async (req, res) => {
  const { id, token } = parse(z.object({
    id: z.coerce.number({ error: "This link is not complete." }).int().positive().max(2_000_000_000),
    token: z.string({ error: "This link is not complete." }).max(100),
  }), { ...req.body, ...req.query });
  if (!(await unsubscribe(id, token))) throw new Problem(400, "This link is not valid.");
  res.json({ ok: true });
});
