import { sendCallerText } from "@/lib/server/caller-sms";
import { agentSignatureOk, book, findSlots } from "@/lib/server/calendar";

export const maxDuration = 30;

// The voice agent asks for free times and books them here, so calendar tokens stay on the website.
// Every request is signed by the agent (agentSignatureOk); nothing else can call it.
export async function POST(req: Request) {
  const raw = await req.text();
  if (!agentSignatureOk(raw, req.headers.get("x-hajib-ts"), req.headers.get("x-hajib-sign"))) {
    return Response.json({ ok: false, reason: "unauthorized" }, { status: 401 });
  }
  let body: Record<string, unknown>;
  try {
    body = JSON.parse(raw);
  } catch {
    return Response.json({ ok: false, reason: "bad_request" }, { status: 400 });
  }
  const org = String(body.org ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(org)) return Response.json({ ok: false, reason: "bad_request" }, { status: 400 });
  try {
    if (body.action === "slots") {
      return Response.json(await findSlots(org, String(body.service ?? ""), String(body.day ?? "")));
    }
    if (body.action === "text") {
      const kind = String(body.kind ?? "");
      if (kind !== "address" && kind !== "link") return Response.json({ ok: false, reason: "bad_request" }, { status: 400 });
      return Response.json(
        await sendCallerText(org, {
          to: String(body.to ?? ""),
          callId: typeof body.call_id === "string" && /^[0-9a-f-]{36}$/i.test(body.call_id) ? body.call_id : null,
          kind,
          link: String(body.link ?? ""),
        }),
      );
    }
    if (body.action === "book") {
      const booked = await book(org, {
          service: String(body.service ?? ""),
          start: String(body.start ?? ""),
          name: String(body.name ?? ""),
          phone: String(body.phone ?? ""),
          notes: String(body.notes ?? ""),
          callId: typeof body.call_id === "string" && /^[0-9a-f-]{36}$/i.test(body.call_id) ? body.call_id : null,
      });
      // A confirmation text, only to the caller on the line: the number the call came from (sent by
      // the agent from the phone network, never typed or said) and only when it is the booking's
      // number. Website chats send no verified number, so they never text.
      let texted = false;
      if (booked.ok && body.confirm_text === true) {
        const phone = String(body.phone ?? "").replace(/[^\d+]/g, "");
        const asked = /^\+1\d{10}$/.test(phone) ? phone : /^1?\d{10}$/.test(phone) ? `+1${phone.slice(-10)}` : "";
        const verified = typeof body.caller === "string" && /^\+1\d{10}$/.test(body.caller) ? body.caller : "";
        const to = asked && verified && asked === verified ? verified : "";
        if (to) {
          const sent = await sendCallerText(org, { to, callId: null, kind: "booking", when: booked.when, service: booked.service }).catch(() => null);
          texted = !!sent?.ok;
        }
      }
      return Response.json({ ...booked, texted });
    }
  } catch (e) {
    console.error("booking failed", e instanceof Error ? e.message : e);
    return Response.json({ ok: false, reason: "calendar_error" });
  }
  return Response.json({ ok: false, reason: "bad_request" }, { status: 400 });
}
