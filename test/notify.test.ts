import { describe, expect, it } from "vitest";
import {
  composeNotification,
  deliverPending,
  isPermanentFailure,
  parseRecipient,
  type Claimed,
  type OutboxStore,
} from "../apps/dashboard/lib/core/notify.js";
import { CarrierError, sendSms, type FetchLike } from "../apps/dashboard/lib/core/twilio.js";

const row = (over: Partial<Claimed> = {}): Claimed => ({
  id: "11111111-0000-0000-0000-000000000001",
  organization_id: "aaaaaaaa-0000-0000-0000-000000000001",
  message_id: "22222222-0000-0000-0000-000000000002",
  channel: "email",
  address: "desk@example.com",
  attempts: 1,
  caller_name: "Sara",
  callback_phone: "+13175550123",
  callback_email: null,
  body: "Wants to book a nikah on Friday.",
  urgency: "normal",
  org_name: "Masjid Example",
  ...over,
});

// A store kept in memory: records what the sender reports, hands out the rows it is given once.
function memoryStore(rows: Claimed[]) {
  const finished: Array<{ id: string; outcome: string; detail: string | null | undefined }> = [];
  const store: OutboxStore = {
    claim: async () => rows.splice(0, rows.length),
    finish: async (id, outcome, detail) => {
      finished.push({ id, outcome, detail });
      return outcome;
    },
  };
  return { store, finished };
}

describe("settings validation", () => {
  it("accepts an email and stores it in lower case", () => {
    expect(parseRecipient("email", "  Desk@Example.COM ")).toEqual({ channel: "email", address: "desk@example.com" });
  });

  it("refuses something that is not an email", () => {
    expect(parseRecipient("email", "desk at example")).toEqual({ error: "email" });
    expect(parseRecipient("email", "a@b")).toEqual({ error: "email" });
    expect(parseRecipient("email", `${"x".repeat(250)}@example.com`)).toEqual({ error: "email" });
    expect(parseRecipient("email", "a@example.com\r\nBcc: x@evil.com")).toEqual({ error: "email" });
  });

  it("turns a typed phone number into +digits with the shared phone helper", () => {
    expect(parseRecipient("sms", "(317) 555-0100")).toEqual({ channel: "sms", address: "+13175550100" });
    expect(parseRecipient("sms", "+966 50 123 4567")).toEqual({ channel: "sms", address: "+966501234567" });
    expect(parseRecipient("sms", "555-0100")).toEqual({ error: "number" });
  });

  it("refuses an unknown channel", () => {
    expect(parseRecipient("fax", "+13175550100")).toEqual({ error: "channel" });
  });
});

describe("what staff receive", () => {
  it("names the caller, the callback number, the reason, the urgency and links to the message", () => {
    const n = composeNotification(row({ urgency: "urgent" }), "https://hajib.example/");
    expect(n.subject).toBe("Urgent message for Masjid Example");
    expect(n.subject).not.toContain("Sara");
    expect(n.text).toContain("Caller: Sara");
    expect(n.text).toContain("Call back: (317) 555-0123");
    expect(n.text).toContain("Reason: Wants to book a nikah on Friday.");
    expect(n.text).toContain("Urgency: urgent");
    expect(n.text).toContain("https://hajib.example/dashboard/messages#m-22222222-0000-0000-0000-000000000002");
    expect(n.sms).toContain("URGENT");
    expect(n.sms).not.toContain("555-0123");
    expect(n.sms).not.toContain("nikah");
    expect(n.html).not.toContain("Wants to book a nikah on Friday.</span>");
    expect(n.sms).toContain("https://hajib.example/dashboard/messages#m-");
  });

  it("keeps caller text on one line in the subject and keeps the SMS short", () => {
    const n = composeNotification(row({ caller_name: "Eve\r\nBcc: x@evil.com", body: "word ".repeat(200) }), "https://hajib.example");
    expect(n.subject).not.toMatch(/[\r\n]/);
    expect(n.sms.length).toBeLessThanOrEqual(320);
    expect(n.sms).toContain("https://hajib.example/dashboard/messages#m-");
  });

  it("handles a caller with no name and an email callback", () => {
    const n = composeNotification(row({ caller_name: null, callback_phone: null, callback_email: "c@example.com" }), "https://h.example");
    expect(n.text).toContain("Caller: Unknown caller");
    expect(n.text).toContain("Call back: c@example.com");
    expect(n.subject).toBe("New message for Masjid Example");
  });
});

describe("the sender", () => {
  it("sends nothing at all while ALLOW_REAL_OUTBOUND is off", async () => {
    const { store, finished } = memoryStore([row(), row({ id: "x2", channel: "sms", address: "+13175550100" })]);
    let calls = 0;
    const out = await deliverPending({
      store,
      allowRealOutbound: false,
      siteUrl: "https://h.example",
      senders: { email: async () => (calls++, "id"), sms: async () => (calls++, "SM") },
    });
    expect(calls).toBe(0);
    expect(out.wouldSend).toBe(2);
    expect(finished.map((f) => f.outcome)).toEqual(["would_send", "would_send"]);
  });

  it("marks a channel with no sender configured as failed instead of retrying forever", async () => {
    const { store, finished } = memoryStore([row({ channel: "sms", address: "+13175550100" })]);
    const out = await deliverPending({ store, allowRealOutbound: true, siteUrl: "https://h.example", senders: {} });
    expect(out.failed).toBe(1);
    expect(finished[0]).toMatchObject({ outcome: "failed" });
  });

  it("retries a passing problem and gives up at once on a permanent one", async () => {
    const { store, finished } = memoryStore([row(), row({ id: "x2", channel: "sms", address: "+13175550100" })]);
    const out = await deliverPending({
      store,
      allowRealOutbound: true,
      siteUrl: "https://h.example",
      senders: {
        email: async () => {
          throw new Error("timeout");
        },
        sms: async () => {
          throw new CarrierError("The 'To' number is not a valid phone number.", 400, 21211);
        },
      },
    });
    expect(out).toEqual({ sent: 0, wouldSend: 0, retrying: 1, failed: 1 });
    expect(finished.map((f) => f.outcome)).toEqual(["retry", "failed"]);
  });

  it("knows which failures are permanent", () => {
    expect(isPermanentFailure(new CarrierError("bad", 400, 21211))).toBe(true);
    expect(isPermanentFailure(new CarrierError("slow down", 429, null))).toBe(false);
    expect(isPermanentFailure(new CarrierError("down", 503, null))).toBe(false);
    expect(isPermanentFailure(Object.assign(new Error("mailbox unknown"), { responseCode: 550 }))).toBe(true);
    expect(isPermanentFailure(Object.assign(new Error("try later"), { responseCode: 421 }))).toBe(false);
    expect(isPermanentFailure(new Error("socket hang up"))).toBe(false);
  });
});

describe("Twilio SMS", () => {
  const creds = { accountSid: "ACtest", user: "SKtest", secret: "s3cret" };
  function fake(status: number, body: unknown) {
    const calls: Array<{ url: string; method: string; body?: string }> = [];
    const fetchImpl: FetchLike = async (url, init) => {
      calls.push({ url, method: init.method, body: init.body });
      return { ok: status >= 200 && status < 300, status, text: async () => JSON.stringify(body) };
    };
    return { calls, fetchImpl };
  }

  it("posts To, From and Body to the Messages resource", async () => {
    const { calls, fetchImpl } = fake(201, { sid: "SM123" });
    expect(await sendSms(creds, fetchImpl, { from: "+13175550199", to: "+13175550100", body: "hi" })).toBe("SM123");
    expect(calls[0]!.url).toBe("https://api.twilio.com/2010-04-01/Accounts/ACtest/Messages.json");
    expect(calls[0]!.method).toBe("POST");
    expect(Object.fromEntries(new URLSearchParams(calls[0]!.body))).toEqual({ To: "+13175550100", From: "+13175550199", Body: "hi" });
  });

  it("uses a messaging service when one is given instead of a number", async () => {
    const { calls, fetchImpl } = fake(201, { sid: "SM9" });
    await sendSms(creds, fetchImpl, { from: "MG0123456789abcdef0123456789abcdef", to: "+13175550100", body: "hi" });
    const p = Object.fromEntries(new URLSearchParams(calls[0]!.body));
    expect(p.MessagingServiceSid).toBe("MG0123456789abcdef0123456789abcdef");
    expect(p.From).toBeUndefined();
  });

  it("surfaces a carrier refusal as a CarrierError", async () => {
    const { fetchImpl } = fake(400, { message: "invalid To", code: 21211 });
    await expect(sendSms(creds, fetchImpl, { from: "+13175550199", to: "+1", body: "hi" })).rejects.toBeInstanceOf(CarrierError);
  });
});
