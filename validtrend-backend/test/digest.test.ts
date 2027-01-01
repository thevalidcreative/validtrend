import type { AddressInfo } from "node:net";
import { simpleParser, type ParsedMail } from "mailparser";
import { SMTPServer } from "smtp-server";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { config } from "../src/config.ts";
import { migrate, pool, query } from "../src/db.ts";
import { runDigest } from "../src/jobs.ts";
import { addTrend, browser, reset } from "./helpers.ts";

// A real mail server on this machine, so the emails are sent and read for real.
const inbox: ParsedMail[] = [];
const server = new SMTPServer({
  disabledCommands: ["AUTH", "STARTTLS"],
  onData(stream, _session, done) {
    simpleParser(stream).then((mail) => {
      inbox.push(mail);
      done();
    }, done);
  },
});

beforeAll(async () => {
  await migrate();
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
});
beforeEach(async () => {
  await reset();
  inbox.length = 0;
  config.smtpUrl = `smtp://127.0.0.1:${(server.server.address() as AddressInfo).port}`;
  config.mailFrom = "ValidTrend <digest@example.com>";
});
afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await pool.end();
});

const join = async (email: string) => {
  await browser().post("/api/subscribe").send({ email }).expect(202);
  const token = inbox.at(-1)!.text!.match(/token=([\w-]+)/)![1]!;
  await browser().post("/api/subscribe/confirm").send({ token }).expect(200);
  return token;
};

test("the digest stays off until email is set up", async () => {
  config.smtpUrl = "";
  const { body } = await browser().post("/api/subscribe").send({ email: "a@example.com" }).expect(503);
  expect(body.error).toMatch(/not switched on/);
  expect((await query("SELECT 1 FROM subscribers")).rowCount).toBe(0);
});

test("signing up needs a confirmed address and reveals nothing", async () => {
  await browser().post("/api/subscribe").send({ email: "not-an-email" }).expect(400);
  const token = await join("Ada@Example.com");
  expect(inbox[0]!.subject).toMatch(/Confirm/);
  await browser().post("/api/subscribe/confirm").send({ token }).expect(400);
  await browser().post("/api/subscribe").send({ email: "ada@example.com" }).expect(202);
  expect(inbox).toHaveLength(1);
});

test("an expired link does not work, and a second request soon after sends nothing", async () => {
  await browser().post("/api/subscribe").send({ email: "b@example.com" }).expect(202);
  await browser().post("/api/subscribe").send({ email: "b@example.com" }).expect(202);
  expect(inbox).toHaveLength(1);
  await query("UPDATE subscribers SET confirm_sent_at = NOW() - INTERVAL '3 days'");
  const token = inbox[0]!.text!.match(/token=([\w-]+)/)![1]!;
  await browser().post("/api/subscribe/confirm").send({ token }).expect(400);
});

test("the digest goes once a week to confirmed people, and one click stops it", async () => {
  await join("ada@example.com");
  await query("INSERT INTO subscribers (email) VALUES ('never-confirmed@example.com')");
  inbox.length = 0;
  expect(await runDigest()).toMatchObject({ sent: 0, reason: expect.any(String) });

  for (const title of ["One <b>", "Two", "Three"]) await addTrend({ title, score: 50, trend_status: "rising" });
  await addTrend({ title: "Demo thing", score: 99, is_demo: true });
  expect(await runDigest()).toMatchObject({ sent: 1, failed: 0 });
  expect(await runDigest()).toMatchObject({ sent: 0 });
  expect(inbox).toHaveLength(1);
  const mail = inbox[0]!;
  expect(mail.text).toContain("Source: ValidTrend community");
  expect(mail.html).toContain("One &lt;b&gt;");
  expect(mail.text).not.toContain("Demo thing");

  const list = mail.headers.get("list") as { unsubscribe: { url: string } };
  const link = new URL(list.unsubscribe.url);
  await browser().post(`/api/unsubscribe?id=${link.searchParams.get("id")}&token=wrong`).expect(400);
  await browser().post(link.pathname + link.search).type("form").send("List-Unsubscribe=One-Click").expect(200);
  await query("DELETE FROM digest_sends");
  expect(await runDigest()).toMatchObject({ sent: 0 });
});

test("a failed email is tried again next time", async () => {
  await join("ada@example.com");
  for (const title of ["One", "Two", "Three"]) await addTrend({ title, score: 50 });
  await query("UPDATE subscribers SET email = 'bad address@@'");
  const error = console.error;
  console.error = () => {};
  expect(await runDigest()).toMatchObject({ sent: 0, failed: 1 });
  console.error = error;
  expect((await query("SELECT 1 FROM digest_sends")).rowCount).toBe(0);
});
