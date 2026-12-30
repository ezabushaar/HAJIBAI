import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createTransport } from "nodemailer";
import type { Claimed, OutboxStore, Senders } from "../core/notify";
import { sendSms } from "../core/twilio";
import { config } from "./env";

// The outbox as the sender sees it: two database functions, run with the server key.
export function outboxStore(db: SupabaseClient): OutboxStore {
  return {
    async claim(limit) {
      const { data, error } = await db.rpc("claim_notifications", { p_limit: limit });
      if (error) throw new Error(error.message);
      return (data ?? []) as Claimed[];
    },
    async finish(id, outcome, detail) {
      const { data, error } = await db.rpc("finish_notification", { p_id: id, p_outcome: outcome, p_detail: detail ?? null });
      if (error) throw new Error(error.message);
      return (data as string | null) ?? null;
    },
  };
}

// Real senders, built only from settings that exist. Email goes through the same mailbox that
// sends sign-in links; text messages through the same Twilio account that buys numbers.
// No new vendor. Credentials stay in this file and are never logged.
export function notifySenders(): Senders {
  const c = config();
  const senders: Senders = {};
  if (c.smtp) {
    const smtp = c.smtp;
    const mailer = createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.port === 465,
      auth: { user: smtp.user, pass: smtp.pass },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    });
    senders.email = async (to, subject, text, html) => {
      const info = await mailer.sendMail({ from: smtp.from, to, subject, text, ...(html ? { html } : {}) });
      return info.messageId;
    };
  }
  // Staff alert texts are on hold with the rest of texting (HAJIB_TEXTING).
  if (c.sms && c.textingFeature) {
    const sms = c.sms;
    senders.sms = (to, body) =>
      sendSms({ accountSid: sms.accountSid, user: sms.user, secret: sms.secret }, fetch, { from: sms.from, to, body });
  }
  return senders;
}
