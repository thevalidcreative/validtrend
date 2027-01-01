import { createHash, randomBytes } from "node:crypto";
import nodemailer, { type Transporter } from "nodemailer";
import { config } from "../config.ts";
import { query } from "../db.ts";
import { listTrends, type Trend } from "../trends.ts";
import { sameText, sign } from "./identity.ts";
import { escape, statusLabel } from "./text.ts";

let transport: Transporter | undefined;
const mailer = () => (transport ??= nodemailer.createTransport(config.smtpUrl));

const hash = (token: string) => createHash("sha256").update(token).digest("hex");
const unsubscribeToken = (id: number) => sign("unsubscribe", String(id));

const page = (body: string) =>
  `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#0c1230;line-height:1.5">${body}</div>`;

/** Starts a sign-up. Says nothing about whether the address was already known. */
export async function startSubscription(email: string) {
  const { rows } = await query<{ id: number; confirmed_at: Date | null; unsubscribed_at: Date | null; recent: boolean }>(
    `INSERT INTO subscribers (email) VALUES ($1) ON CONFLICT (email) DO UPDATE SET email = EXCLUDED.email
     RETURNING id, confirmed_at, unsubscribed_at, COALESCE(confirm_sent_at > NOW() - INTERVAL '10 minutes', FALSE) AS recent`,
    [email],
  );
  const person = rows[0]!;
  if ((person.confirmed_at && !person.unsubscribed_at) || person.recent) return;

  const token = randomBytes(24).toString("base64url");
  const link = `${config.publicUrl}/digest/confirm?token=${token}`;
  await query("UPDATE subscribers SET confirm_hash = $2, confirm_sent_at = NOW() WHERE id = $1", [person.id, hash(token)]);
  try {
    await mailer().sendMail({
      from: config.mailFrom,
      to: email,
      subject: "Confirm your ValidTrend digest",
      text: `Confirm that you want the weekly ValidTrend digest:\n${link}\n\nThe link works for 48 hours. If you did not ask for this, ignore it and nothing will be sent.`,
      html: page(`<h1 style="font-size:22px">Confirm your weekly digest</h1><p><a href="${link}">Confirm my email</a></p><p>The link works for 48 hours. If you did not ask for this, ignore it and nothing will be sent.</p>`),
    });
  } catch (error) {
    // Lets the person try again straight away.
    await query("UPDATE subscribers SET confirm_sent_at = NULL WHERE id = $1", [person.id]);
    throw error;
  }
}

export async function confirmSubscription(token: string) {
  const { rowCount } = await query(
    `UPDATE subscribers SET confirmed_at = NOW(), unsubscribed_at = NULL, confirm_hash = NULL
     WHERE confirm_hash = $1 AND confirm_sent_at > NOW() - INTERVAL '48 hours'`,
    [hash(token)],
  );
  return rowCount === 1;
}

export async function unsubscribe(id: number, token: string) {
  if (!sameText(token, unsubscribeToken(id))) return false;
  await query("UPDATE subscribers SET unsubscribed_at = COALESCE(unsubscribed_at, NOW()) WHERE id = $1", [id]);
  return true;
}

function digestBody(trends: Trend[], unsubscribeLink: string) {
  const facts = (trend: Trend) =>
    `${statusLabel[trend.status]}, score ${trend.score} of 100. Source: ${trend.source.name}, updated ${trend.updated_at.toISOString().slice(0, 10)}.`;
  return {
    text: `This week on ValidTrend\n\n${trends
      .map((trend, i) => `${i + 1}. ${trend.title}\n${facts(trend)}\n${config.publicUrl}${trend.path}`)
      .join("\n\n")}\n\nStop these emails: ${unsubscribeLink}`,
    html: page(
      `<h1 style="font-size:22px">This week on ValidTrend</h1><ol>${trends
        .map((trend) => `<li style="margin-bottom:14px"><a href="${escape(config.publicUrl + trend.path)}"><b>${escape(trend.title)}</b></a><br>${escape(facts(trend))}</li>`)
        .join("")}</ol><p style="font-size:13px"><a href="${escape(unsubscribeLink)}">Stop these emails</a></p>`,
    ),
  };
}

/** Sends this week's digest to everyone confirmed who has not had it yet. */
export async function sendDigest() {
  const { trends } = await listTrends({ redistributable: true, days: 14, sort: "score", limit: 8 });
  const scored = trends.filter((trend) => trend.score !== null);
  if (scored.length < 3) return { sent: 0, failed: 0, reason: "Fewer than three scored trends this week." };

  const { rows } = await query<{ id: number; email: string }>(
    "SELECT id, email FROM subscribers WHERE confirmed_at IS NOT NULL AND unsubscribed_at IS NULL ORDER BY id",
  );
  let sent = 0;
  let failed = 0;
  for (const person of rows) {
    // Claiming the week first means a crash or a second server cannot send twice.
    const claim = await query(
      "INSERT INTO digest_sends (subscriber_id, week) VALUES ($1, date_trunc('week', NOW())::date) ON CONFLICT DO NOTHING",
      [person.id],
    );
    if (!claim.rowCount) continue;
    const params = `id=${person.id}&token=${unsubscribeToken(person.id)}`;
    try {
      await mailer().sendMail({
        from: config.mailFrom,
        to: person.email,
        subject: `This week: ${scored[0]!.title}`,
        ...digestBody(scored, `${config.publicUrl}/digest/unsubscribe?${params}`),
        headers: {
          "List-Unsubscribe": `<${config.publicUrl}/api/unsubscribe?${params}>`,
          "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        },
      });
      sent++;
    } catch (error) {
      failed++;
      console.error("Digest email failed:", error instanceof Error ? error.message : error);
      await query("DELETE FROM digest_sends WHERE subscriber_id = $1 AND week = date_trunc('week', NOW())::date", [person.id]);
    }
  }
  return { sent, failed, reason: null };
}
