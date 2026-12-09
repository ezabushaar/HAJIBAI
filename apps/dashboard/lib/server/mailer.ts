import "server-only";
import nodemailer from "nodemailer";
import { config } from "./env";
import { beat } from "./heartbeat";
import { errorText, logError } from "./log";

// Sends one email through the hajib.ai mailbox. Returns false instead of throwing, so a mail
// problem never breaks the page or request that asked for it.
export async function sendMail(to: string[], mail: { subject: string; text: string; html: string }): Promise<boolean> {
  const smtp = config().smtp;
  if (!smtp || !to.length) return false;
  try {
    const transport = nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.port === 465,
      auth: { user: smtp.user, pass: smtp.pass },
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 10000,
    });
    await transport.sendMail({ from: smtp.from, to, subject: mail.subject, text: mail.text, html: mail.html });
    await beat("email", true);
    return true;
  } catch (e) {
    await logError("call email failed", { error: errorText(e) });
    await beat("email", false, "the mail server refused or did not answer");
    return false;
  }
}
