import { test } from "vitest";
import express from "express";
import supertest from "supertest";
import { config } from "../src/config.ts";
import { limit } from "../src/routes/http.ts";

test("rate limits answer with 429 and a plain message", async () => {
  const scale = config.rateLimitScale;
  config.rateLimitScale = 1;
  const app = express().get("/", limit(2, 1, "Slow down."), (_req, res) => void res.send("ok"));
  config.rateLimitScale = scale;
  await supertest(app).get("/").expect(200);
  await supertest(app).get("/").expect(200);
  await supertest(app).get("/").expect(429, { error: "Slow down." });
});
