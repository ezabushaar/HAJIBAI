import "server-only";
import { canTakeCalls, trialStatus, type BillingState } from "@/lib/core/billing";
import { randomUUID } from "node:crypto";
import { AccessToken, AgentDispatchClient, RoomServiceClient, SipClient } from "livekit-server-sdk";
import type { OutboundDeps } from "@/lib/core/outbound-flow";
import { outboundSwitch, type OutboundFacts } from "@/lib/core/outbound";
import { adminDb } from "./admin-db";
import { config } from "./env";

// The real database (server role) and LiveKit behind the outbound routes. Every query names the
// organization; the room lookup for hang-up is checked against the organization in the flow.
// Returns null when the site has no server database key. Without LiveKit settings outbound is off:
// attempts are still recorded as not dialed.
// The LiveKit trunk that may send this number as caller ID: Twilio's for Twilio numbers, the Telnyx
// outbound trunk for Telnyx numbers. Null when the number is from Telnyx and Telnyx outbound is
// not turned on yet (Admin, Platform status).
export async function trunkForNumber(e164: string, twilioTrunk: string | null): Promise<string | null> {
  const db = adminDb();
  const { data } = await db.from("phone_numbers").select("carrier").eq("e164", e164).maybeSingle();
  if ((data?.carrier as string | undefined) !== "telnyx") return twilioTrunk;
  const { data: t } = await db.from("telnyx_setup").select("livekit_outbound_trunk_id").eq("id", true).maybeSingle();
  return (t?.livekit_outbound_trunk_id as string | null) ?? null;
}

// The number and trunk a call from this organization goes out on: the newest number (the main one)
// when its carrier can send it, otherwise another number of theirs that can.
export async function outboundRoute(orgId: string, twilioTrunk: string | null): Promise<{ from: string; trunk: string } | null> {
  const { data } = await adminDb().from("phone_numbers").select("e164, created_at").eq("organization_id", orgId).order("created_at", { ascending: false });
  const nums = (data ?? []).map((n) => String(n.e164));
  for (const from of nums) {
    const trunk = await trunkForNumber(from, twilioTrunk);
    if (trunk) return { from, trunk };
  }
  return null;
}

export function outboundDeps(): OutboundDeps | null {
  const c = config();
  if (!c.serviceKey || !c.supabaseUrl) return null;
  const db = adminDb();
  const livekit = () => {
    if (!c.livekitWeb) throw new Error("LiveKit is not configured");
    return c.livekitWeb;
  };
  const rooms = () => {
    const lk = livekit();
    return new RoomServiceClient(lk.httpUrl, lk.key, lk.secret);
  };
  return {
    switch: c.livekitWeb ? outboundSwitch({ allowRealOutbound: c.allowRealOutbound, outboundTrunkId: c.outboundTrunkId }) : { on: false },
    now: () => new Date(),
    newId: () => randomUUID(),
    async facts(orgId, to) {
      const { data, error } = await db.rpc("outbound_facts", { p_org: orgId, p_to: to });
      if (error) throw new Error("outbound facts not read");
      const row = (Array.isArray(data) ? data[0] : data) as OutboundFacts | undefined;
      if (!row) return null;
      // The owner's calling hours (Smart features) and the billing state. Read here so
      // outbound_facts stays as it is.
      const [{ data: hours }, { data: bill }] = await Promise.all([
        db.from("receptionist_configs")
          .select("team_call_from, team_call_until, ai_call_from, ai_call_until")
          .eq("organization_id", orgId)
          .maybeSingle(),
        db.from("billing_accounts")
          .select("plan, status, trial_ends_at, trial_call_limit")
          .eq("organization_id", orgId)
          .maybeSingle(),
      ]);
      const billing = (bill ?? null) as BillingState;
      const money = { billing_active: canTakeCalls(billing), on_trial: trialStatus(billing, 0).onTrial };
      return hours
        ? {
            ...row,
            ...money,
            team_window: { from: hours.team_call_from as number, until: hours.team_call_until as number },
            ai_window: { from: hours.ai_call_from as number, until: hours.ai_call_until as number },
          }
        : { ...row, ...money };
    },
    async messagePhone(orgId, messageId) {
      const { data } = await db.from("messages").select("callback_phone").eq("organization_id", orgId).eq("id", messageId).maybeSingle();
      return (data?.callback_phone as string | null) ?? null;
    },
    async insertAttempt(row) {
      const { error } = await db.from("outbound_calls").insert(row);
      if (error) throw new Error("outbound attempt not saved");
    },
    async updateAttempt(orgId, id, patch) {
      await db.from("outbound_calls").update(patch).eq("organization_id", orgId).eq("id", id);
    },
    async findAttemptByRoom(room) {
      const { data } = await db
        .from("outbound_calls")
        .select("id, organization_id, kind, room, call_id, created_at, ended_at")
        .eq("room", room)
        .maybeSingle();
      return (data as Awaited<ReturnType<OutboundDeps["findAttemptByRoom"]>>) ?? null;
    },
    async insertCall(row) {
      const { data } = await db.from("calls").insert(row).select("id").maybeSingle();
      return (data?.id as string | undefined) ?? null;
    },
    async updateCall(orgId, id, patch) {
      await db.from("calls").update(patch).eq("organization_id", orgId).eq("id", id);
    },
    async createRoom(name, opts) {
      await rooms().createRoom({ name, ...opts });
    },
    async deleteRoom(name) {
      await rooms().deleteRoom(name);
    },
    async dial(trunkId, to, room, opts) {
      const lk = livekit();
      // A Telnyx number calls out on the Telnyx trunk: Twilio will not send a caller ID it does
      // not own.
      const route = await trunkForNumber(opts.fromNumber, trunkId);
      if (!route) throw new Error("telnyx_outbound_off");
      trunkId = route;
      // fromNumber is sent as sip_number: the caller ID for this one call, on a trunk that allows
      // any number ("*"). It is always the organization's own number (see outbound-flow.ts).
      await new SipClient(lk.httpUrl, lk.key, lk.secret).createSipParticipant(trunkId, to, room, {
        fromNumber: opts.fromNumber,
        participantIdentity: opts.participantIdentity,
        participantName: opts.participantName,
        waitUntilAnswered: opts.waitUntilAnswered,
        ringingTimeout: opts.ringingTimeout,
        maxCallDuration: opts.maxCallDuration,
        hidePhoneNumber: false,
      });
    },
    async dispatchAgent(room, metadata) {
      const lk = livekit();
      await new AgentDispatchClient(lk.httpUrl, lk.key, lk.secret).createDispatch(room, "hajib-receptionist", { metadata });
    },
    async browserToken(room, identity) {
      const lk = livekit();
      const token = new AccessToken(lk.key, lk.secret, { identity, name: "Team", ttl: "70m" });
      token.addGrant({ room, roomJoin: true, canPublish: true, canSubscribe: true, canPublishData: true, canUpdateOwnMetadata: false });
      return { url: lk.wsUrl, token: await token.toJwt() };
    },
  };
}
