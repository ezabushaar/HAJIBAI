"use server";

import { randomBytes } from "node:crypto";

import { revalidatePath } from "next/cache";
import { checkBusinessProfile } from "@/lib/core/business-profile";
import { fixRange } from "@/lib/core/hour-range";
import { redirect } from "next/navigation";
import { toE164 } from "@/lib/core/phone";
import { greetingProblem } from "@/lib/core/greeting";
import { isTimeZone } from "@/lib/core/timezone";
import { isPersona, isSpeed } from "@/lib/core/personas";
import { packFor } from "@/lib/core/packs";
import { isVoice, isLanguage } from "@/lib/core/voices";
import { canManage, requireOrg, supabaseServer } from "@/lib/supabase/server";
import { config } from "@/lib/server/env";

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
// A real calendar date: "2026-02-31" has the right shape and is still refused.
const isRealDate = (value: string) => {
  if (!DATE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
};
// The Receptionist settings are split into tabs. Each action sends the person back to the tab its
// form lives on, so a problem or a "saved" note appears next to what they just changed.
const SETTINGS = "/dashboard/settings";
const HOURS = "/dashboard/settings/hours";
const CALLS = "/dashboard/settings/calls";
const where = (formData: FormData, page = SETTINGS) => (formData.get("from") === "onboarding" ? "/onboarding" : page);

async function manager(formData: FormData, page = SETTINGS) {
  const ctx = await requireOrg();
  if (!canManage(ctx.org.role)) redirect(`${where(formData, page)}?error=role`);
  return ctx;
}

const refresh = () => {
  revalidatePath("/dashboard", "layout");
  revalidatePath("/onboarding");
};

export async function createOrg(formData: FormData) {
  const supabase = await supabaseServer();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) redirect("/login");
  const profile = checkBusinessProfile({
    legal_name: formData.get("legal_name"),
    ein: formData.get("ein"),
    owner_name: formData.get("owner_name"),
    contact_phone: formData.get("contact_phone"),
    street: formData.get("street"),
    city: formData.get("city"),
    state: formData.get("state"),
    postal: formData.get("postal"),
  });
  if (!profile.ok) redirect(`/onboarding?error=${profile.error}`);
  const { data: orgId, error } = await supabase.rpc("create_organization", {
    p_name: String(formData.get("name") ?? ""),
    p_business_type: String(formData.get("business_type") ?? "other"),
    p_timezone: String(formData.get("timezone") ?? ""),
  });
  if (error) {
    const code = error.code === "55000" ? "signups_closed" : error.code === "23505" ? "exists" : error.code === "22023" || error.code === "23514" ? "input" : "failed";
    redirect(`/onboarding?error=${code}`);
  }
  const p = profile.value;
  const org = orgId as string;
  // The business record and its main address. A failure here does not undo the account: the
  // owner can finish both from Settings, and the address is also asked before a number is bought.
  const saved = await supabase.from("business_profiles").upsert({
    organization_id: org, legal_name: p.legal_name, ein: p.ein, owner_name: p.owner_name, contact_phone: p.contact_phone,
  });
  if (saved.error) console.error("business profile not saved", saved.error.code);
  const place = await supabase.rpc("add_emergency_location", {
    p_org: org, p_label: "Main office", p_street: p.street, p_detail: "", p_city: p.city, p_state: p.state, p_postal: p.postal, p_personal: false,
  });
  if (place.error) console.error("business address not saved", place.error.code);
  refresh();
  // The website typed on the first screen is carried to the next step, where it is read once the
  // owner confirms it is theirs.
  const site = String(formData.get("website") ?? "").trim().slice(0, 300);
  redirect(site ? `/onboarding?site=${encodeURIComponent(site)}` : "/onboarding");
}

// Step two of setup: the greeting, and optionally a first set of opening hours.
export async function saveBasics(formData: FormData) {
  const { supabase, user, org } = await manager(formData);
  const greeting = String(formData.get("greeting") ?? "").trim();
  if (greetingProblem(greeting)) redirect(`${where(formData)}?error=greeting`);
  // "Approve and go live" saves and publishes in one step. Any other save is a draft, and callers
  // keep hearing nothing new until someone approves it.
  const now = new Date().toISOString();
  const changes =
    formData.get("intent") === "live"
      ? { greeting, published: true, approved_by: user.id, approved_at: now, updated_at: now }
      : { greeting, published: false, updated_at: now };
  const { data: updated, error } = await supabase
    .from("receptionist_configs")
    .update(changes)
    .eq("organization_id", org.id)
    .select("organization_id");
  if (error) redirect(`${where(formData)}?error=failed`);
  if (!updated?.length) {
    // An organization set up by staff may have no settings record yet. Create it on first save.
    const { error: insertError } = await supabase
      .from("receptionist_configs")
      .insert({ organization_id: org.id, display_name: org.name, timezone: "America/New_York", ...changes });
    if (insertError) redirect(`${where(formData)}?error=failed`);
  }

  const days = [...new Set(formData.getAll("day").map((d) => Number(d)))].filter((d) => Number.isInteger(d) && d >= 0 && d <= 6);
  const opens = String(formData.get("opens") ?? "");
  const closes = String(formData.get("closes") ?? "");
  if (days.length && TIME.test(opens) && TIME.test(closes) && opens < closes) {
    const { count } = await supabase.from("hours_windows").select("id", { count: "exact", head: true });
    if (!count) {
      await supabase
        .from("hours_windows")
        .insert(days.map((weekday) => ({ organization_id: org.id, label: "Office", weekday, opens, closes })));
    }
  }
  refresh();
  redirect(formData.get("from") === "onboarding" ? "/onboarding" : `${SETTINGS}?saved=${formData.get("intent") === "live" ? "live" : "draft"}`);
}

export async function setLive(formData: FormData) {
  const { supabase, user, org } = await manager(formData);
  const live = formData.get("live") === "1";
  if (live) {
    const { data: cfg } = await supabase.from("receptionist_configs").select("greeting").maybeSingle();
    if (greetingProblem(cfg?.greeting ?? "")) redirect(`${where(formData)}?error=greeting`);
  }
  await supabase
    .from("receptionist_configs")
    .update(live ? { published: true, approved_by: user.id, approved_at: new Date().toISOString() } : { published: false })
    .eq("organization_id", org.id);
  refresh();
  redirect(where(formData));
}

export async function addAnswer(formData: FormData) {
  const { supabase, user, org } = await manager(formData);
  const question = String(formData.get("question") ?? "").trim().slice(0, 300);
  const answer = String(formData.get("answer") ?? "").trim().slice(0, 1000);
  if (question && answer) {
    // "Save and approve" approves in the same step. Anything else is a draft the receptionist never uses.
    const approved = formData.get("intent") === "approve";
    await supabase
      .from("knowledge_items")
      .insert({ organization_id: org.id, question, answer, approved, approved_by: approved ? user.id : null });
  }
  refresh();
}

export async function addHours(formData: FormData) {
  const { supabase, org } = await manager(formData, HOURS);
  const weekday = Number(formData.get("weekday"));
  const opens = String(formData.get("opens") ?? "");
  const closes = String(formData.get("closes") ?? "");
  const label = String(formData.get("label") ?? "").trim().slice(0, 40) || "Office";
  if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6 || !TIME.test(opens) || !TIME.test(closes) || opens >= closes) {
    redirect(`${HOURS}?error=hours`);
  }
  await supabase.from("hours_windows").insert({ organization_id: org.id, label, weekday, opens, closes });
  refresh();
  redirect(HOURS);
}

export async function removeHours(formData: FormData) {
  const { supabase } = await manager(formData, HOURS);
  await supabase.from("hours_windows").delete().eq("id", String(formData.get("id")));
  refresh();
  redirect(HOURS);
}

// A dated change to the regular week: closed all day, or open for special hours. An empty label
// means it covers every schedule the organization has.
export async function addClosure(formData: FormData) {
  const { supabase, org } = await manager(formData, HOURS);
  const on_date = String(formData.get("on_date") ?? "");
  const label = String(formData.get("label") ?? "").trim().slice(0, 40);
  const note = String(formData.get("note") ?? "").trim().slice(0, 120);
  const greeting = String(formData.get("greeting") ?? "").trim().slice(0, 500);
  const special = formData.get("kind") === "special";
  const opens = String(formData.get("opens") ?? "");
  const closes = String(formData.get("closes") ?? "");
  if (!isRealDate(on_date) || (special && !(TIME.test(opens) && TIME.test(closes) && opens < closes))) {
    redirect(`${HOURS}?error=date`);
  }
  // One entry per schedule per day, so a new one replaces the old instead of arguing with it.
  await supabase.from("schedule_exceptions").delete().eq("organization_id", org.id).eq("on_date", on_date).eq("label", label);
  const { error } = await supabase.from("schedule_exceptions").insert({
    organization_id: org.id,
    on_date,
    label,
    note,
    greeting,
    closed: !special,
    opens: special ? opens : null,
    closes: special ? closes : null,
  });
  if (error) redirect(`${HOURS}?error=failed`);
  refresh();
  redirect(HOURS);
}

export async function removeClosure(formData: FormData) {
  const { supabase } = await manager(formData, HOURS);
  await supabase.from("schedule_exceptions").delete().eq("id", String(formData.get("id")));
  refresh();
  redirect(HOURS);
}

// Opening hours and "today" are read in this time zone, so a wrong one gives callers wrong answers.
export async function setTimezone(formData: FormData) {
  const { supabase, org } = await manager(formData, HOURS);
  const timezone = String(formData.get("timezone") ?? "");
  if (!isTimeZone(timezone)) redirect(`${HOURS}?error=timezone`);
  const { error } = await supabase
    .from("receptionist_configs")
    .update({ timezone, updated_at: new Date().toISOString() })
    .eq("organization_id", org.id);
  if (error) redirect(`${HOURS}?error=failed`);
  refresh();
  redirect(`${HOURS}?saved=timezone`);
}

// The voice callers hear. Only the short name is stored. The voice agent maps it to a real voice.
export async function setVoice(formData: FormData) {
  const { supabase, org } = await manager(formData, SETTINGS);
  const voice = String(formData.get("voice") ?? "");
  if (!isVoice(voice)) redirect(`${SETTINGS}?error=voice`);
  const { error } = await supabase
    .from("receptionist_configs")
    .update({ voice, updated_at: new Date().toISOString() })
    .eq("organization_id", org.id);
  if (error) redirect(`${SETTINGS}?error=failed`);
  refresh();
  redirect(`${SETTINGS}?saved=voice#voice`);
}

// The languages the receptionist answers in. At least one; the first one picked leads.
export async function setLanguages(formData: FormData) {
  const { supabase, org } = await manager(formData, SETTINGS);
  const picked = formData.getAll("languages").map(String).filter(isLanguage);
  const languages = [...new Set(picked)];
  if (!languages.length) redirect(`${SETTINGS}?error=languages#languages`);
  const { error } = await supabase
    .from("receptionist_configs")
    .update({ languages, updated_at: new Date().toISOString() })
    .eq("organization_id", org.id);
  if (error) redirect(`${SETTINGS}?error=failed`);
  refresh();
  redirect(`${SETTINGS}?saved=languages#languages`);
}

// Industry pack: adds the pack's call reasons and bookable services that are not there yet, and
// sets the style. The owner's own entries are never changed or removed.
export async function applyPack(formData: FormData) {
  const { supabase, org } = await manager(formData, SETTINGS);
  const pack = packFor(String(formData.get("pack") ?? ""));
  if (!pack) redirect(`${SETTINGS}?error=failed`);
  const [{ data: reasons }, { data: services }] = await Promise.all([
    supabase.from("call_reasons").select("title").eq("organization_id", org.id),
    supabase.from("booking_services").select("name").eq("organization_id", org.id),
  ]);
  const haveReasons = new Set((reasons ?? []).map((r) => String(r.title).toLowerCase()));
  const haveServices = new Set((services ?? []).map((r) => String(r.name).toLowerCase()));
  const newReasons = pack.reasons.filter((r) => !haveReasons.has(r.title.toLowerCase()));
  if (newReasons.length) {
    await supabase.from("call_reasons").insert(newReasons.map((r, i) => ({ organization_id: org.id, title: r.title, instructions: r.instructions, position: (reasons?.length ?? 0) + i })));
  }
  const newServices = pack.services.filter((s) => !haveServices.has(s.name.toLowerCase()));
  if (newServices.length) {
    await supabase.from("booking_services").insert(newServices.map((s) => ({ organization_id: org.id, name: s.name, minutes: s.minutes })));
  }
  await supabase
    .from("receptionist_configs")
    .update({ persona: pack.persona, ...(pack.orders ? { orders_enabled: true } : {}), updated_at: new Date().toISOString() })
    .eq("organization_id", org.id);
  refresh();
  redirect(`${SETTINGS}?saved=pack`);
}

// Healthcare privacy mode and how long transcripts are kept (empty = kept).
export async function savePrivacy(formData: FormData) {
  const { supabase, org } = await manager(formData, CALLS);
  const raw = String(formData.get("days") ?? "").trim();
  const days = raw ? Math.min(365, Math.max(1, Math.round(Number(raw) || 30))) : null;
  const on = formData.get("enabled") === "on";
  const { error } = await supabase
    .from("receptionist_configs")
    .update({ privacy_mode: on, transcript_days: on && !days ? 30 : days, ...(on ? { caller_texts_enabled: false } : {}), updated_at: new Date().toISOString() })
    .eq("organization_id", org.id);
  if (error) redirect(`${CALLS}?error=failed`);
  refresh();
  redirect(`${CALLS}?saved=privacy#privacy`);
}

// Website chat: on or off. The public key is made the first time chat is turned on.
export async function saveChat(formData: FormData) {
  const { supabase, org } = await manager(formData, CALLS);
  const on = formData.get("enabled") === "on";
  const { data: cur } = await supabase.from("receptionist_configs").select("chat_key").eq("organization_id", org.id).maybeSingle();
  const chat_key = (cur?.chat_key as string | null) || randomBytes(18).toString("base64url");
  const { error } = await supabase
    .from("receptionist_configs")
    .update({ chat_enabled: on, chat_key, updated_at: new Date().toISOString() })
    .eq("organization_id", org.id);
  if (error) redirect(`${CALLS}?error=failed`);
  refresh();
  redirect(`${CALLS}?saved=chat#chat`);
}

// Call recording: off by default. Callers are told in the greeting when it is on.
export async function saveRecording(formData: FormData) {
  const { supabase, org } = await manager(formData, CALLS);
  const days = Math.min(365, Math.max(1, Math.round(Number(formData.get("days")) || 30)));
  const { error } = await supabase
    .from("receptionist_configs")
    .update({ recording_enabled: formData.get("enabled") === "on", recording_days: days, updated_at: new Date().toISOString() })
    .eq("organization_id", org.id);
  if (error) redirect(`${CALLS}?error=failed`);
  refresh();
  redirect(`${CALLS}?saved=recording#recording`);
}

// Texts to callers: on or off, the address to send, and up to five links (https only).
export async function saveCallerTexts(formData: FormData) {
  if (!config().textingFeature) redirect(CALLS);
  const { supabase, org } = await manager(formData, CALLS);
  const labels = formData.getAll("link_label").map((v) => String(v).trim().slice(0, 40));
  const urls = formData.getAll("link_url").map((v) => String(v).trim().slice(0, 300));
  const links = labels.map((label, i) => ({ label, url: urls[i] ?? "" })).filter((l) => l.label && /^https:\/\/\S+$/i.test(l.url));
  const { error } = await supabase
    .from("receptionist_configs")
    .update({
      caller_texts_enabled: formData.get("enabled") === "on",
      caller_text_address: String(formData.get("address") ?? "").trim().slice(0, 200),
      caller_text_links: links,
      updated_at: new Date().toISOString(),
    })
    .eq("organization_id", org.id);
  if (error) redirect(`${CALLS}?error=failed`);
  refresh();
  redirect(`${CALLS}?saved=texts#texts`);
}

// A few sentences about the business, in the owner's own words. The receptionist may use them.
export async function saveAbout(formData: FormData) {
  const { supabase, org } = await manager(formData, SETTINGS);
  const about = String(formData.get("about") ?? "").trim().slice(0, 1200);
  const { error } = await supabase
    .from("receptionist_configs")
    .update({ about, updated_at: new Date().toISOString() })
    .eq("organization_id", org.id);
  if (error) redirect(`${SETTINGS}?error=failed`);
  refresh();
  redirect(`${SETTINGS}?saved=about#about`);
}

export async function setMessageStatus(formData: FormData) {
  const { supabase, org, user } = await requireOrg();
  const status = String(formData.get("status"));
  if (!["new", "seen", "done"].includes(status)) return;
  const id = String(formData.get("id"));
  // Row level security limits this to messages in the user's own organization.
  const { data: before } = await supabase.from("messages").select("status").eq("id", id).maybeSingle();
  const { error } = await supabase.from("messages").update({ status }).eq("id", id);
  if (!error && before) {
    const kind = status === "done" ? "done" : before.status === "done" ? "reopened" : status === "seen" ? "seen" : null;
    if (kind) await logMessageEvent(supabase, org.id, id, user.id, kind);
  }
  revalidatePath("/dashboard", "layout");
}

// The request's history (migration 0061). Best effort: before that migration, nothing is logged.
async function logMessageEvent(supabase: Awaited<ReturnType<typeof requireOrg>>["supabase"], orgId: string, messageId: string, actorId: string, kind: string, detail = "") {
  await supabase.from("message_events").insert({ organization_id: orgId, message_id: messageId, actor_id: actorId, kind, detail });
}

// Who is handling a request. Anyone on the team can take or hand over a request; the person must
// be a member of this location (checked against its own memberships).
export async function assignMessage(formData: FormData) {
  const { supabase, org, user } = await requireOrg();
  const id = String(formData.get("id"));
  const to = String(formData.get("to") ?? "");
  if (to) {
    const { data: member } = await supabase.from("memberships").select("user_id").eq("organization_id", org.id).eq("user_id", to).maybeSingle();
    if (!member) return;
  }
  const { error } = await supabase.from("messages").update({ assigned_to: to || null }).eq("id", id);
  if (!error) await logMessageEvent(supabase, org.id, id, user.id, to ? "assigned" : "unassigned", to);
  revalidatePath("/dashboard/messages");
}

// How calls are handled: transcripts, silence, length, goodbye and the after-hours greeting.
export async function saveCallHandling(formData: FormData) {
  const { supabase, org } = await manager(formData, CALLS);
  const silence = Number(formData.get("silence_seconds"));
  const minutes = Number(formData.get("max_call_minutes"));
  if (!Number.isInteger(silence) || silence < 10 || silence > 300 || !Number.isInteger(minutes) || minutes < 2 || minutes > 60) {
    redirect(`${CALLS}?error=limits`);
  }
  const { error } = await supabase
    .from("receptionist_configs")
    .update({
      transcripts_enabled: formData.get("transcripts_enabled") === "on",
      silence_seconds: silence,
      max_call_minutes: minutes,
      goodbye: String(formData.get("goodbye") ?? "").trim().slice(0, 300),
      after_hours_greeting: String(formData.get("after_hours_greeting") ?? "").trim().slice(0, 500),
      updated_at: new Date().toISOString(),
    })
    .eq("organization_id", org.id);
  if (error) redirect(`${CALLS}?error=failed`);
  refresh();
  redirect(`${CALLS}?saved=handling`);
}

// A number the receptionist will not answer. Accepts US numbers typed any way, or + and digits.
export async function blockNumber(formData: FormData) {
  const { supabase, org } = await manager(formData, CALLS);
  const e164 = toE164(String(formData.get("number") ?? ""));
  if (!e164) redirect(`${CALLS}?error=number`);
  const note = String(formData.get("note") ?? "").trim().slice(0, 120);
  const { error } = await supabase.from("blocked_numbers").insert({ organization_id: org.id, e164, note });
  if (error && error.code !== "23505") redirect(`${CALLS}?error=failed`);
  refresh();
  redirect(CALLS);
}

export async function unblockNumber(formData: FormData) {
  const { supabase, org } = await manager(formData, CALLS);
  await supabase.from("blocked_numbers").delete().eq("organization_id", org.id).eq("id", String(formData.get("id")));
  refresh();
  redirect(CALLS);
}

export async function addCallReason(formData: FormData) {
  const { supabase, org } = await manager(formData, CALLS);
  const title = String(formData.get("title") ?? "").trim().slice(0, 80);
  const instructions = String(formData.get("instructions") ?? "").trim().slice(0, 1000);
  if (!title || !instructions) redirect(`${CALLS}?error=reason`);
  const { count } = await supabase.from("call_reasons").select("id", { count: "exact", head: true });
  const { error } = await supabase.from("call_reasons").insert({ organization_id: org.id, title, instructions, position: count ?? 0 });
  if (error) redirect(`${CALLS}?error=reason_full`);
  refresh();
  redirect(CALLS);
}

export async function removeCallReason(formData: FormData) {
  const { supabase, org } = await manager(formData, CALLS);
  await supabase.from("call_reasons").delete().eq("organization_id", org.id).eq("id", String(formData.get("id")));
  refresh();
  redirect(CALLS);
}

// How the receptionist talks: persona, speaking speed and the owner's own example lines.
export async function savePersona(formData: FormData) {
  const { supabase, org } = await manager(formData);
  const persona = String(formData.get("persona") ?? "");
  const speed = String(formData.get("speaking_speed") ?? "normal");
  if (!isPersona(persona) || !isSpeed(speed)) redirect("/dashboard/settings?error=failed");
  const { error } = await supabase
    .from("receptionist_configs")
    .update({
      persona,
      speaking_speed: speed,
      style_examples: String(formData.get("style_examples") ?? "").trim().slice(0, 1500),
      updated_at: new Date().toISOString(),
    })
    .eq("organization_id", org.id);
  if (error) redirect("/dashboard/settings?error=failed");
  redirect(`${SETTINGS}?saved=persona#persona`);
}

// A web address that receives each call's summary. https only; the voice agent checks it again.
export async function saveWebhook(formData: FormData) {
  const { supabase, org } = await manager(formData);
  const url = String(formData.get("webhook_url") ?? "").trim();
  let ok = url === "";
  if (!ok) {
    try {
      const u = new URL(url);
      ok = u.protocol === "https:" && !u.username && !u.password && (u.port === "" || u.port === "443") && url.length <= 500;
    } catch {
      ok = false;
    }
  }
  if (!ok) redirect(`${CALLS}?error=webhook#integrations`);
  const { error } = await supabase.from("receptionist_configs").update({ webhook_url: url, updated_at: new Date().toISOString() }).eq("organization_id", org.id);
  if (error) redirect(`${CALLS}?error=${error.code === "42501" ? "feature_off" : "failed"}#integrations`);
  redirect(`${CALLS}?saved=webhook#integrations`);
}


export async function saveEmailAlerts(formData: FormData) {
  const { supabase, org } = await manager(formData, CALLS);
  // Email updates (design v6): after each call (every call, only urgent and upset callers, or off),
  // the morning summary and the Monday summary.
  const raw = String(formData.get("call_email_mode") ?? "all");
  const mode = raw === "important" || raw === "off" ? raw : "all";
  const now = new Date().toISOString();
  const base = { email_alerts: mode !== "off", morning_briefing: formData.get("morning_briefing") === "1", updated_at: now };
  let { error } = await supabase
    .from("receptionist_configs")
    .update({ ...base, call_email_mode: mode, weekly_digest: formData.get("weekly_digest") === "1" })
    .eq("organization_id", org.id);
  // Before migration 0065 the new columns are missing: save what exists.
  if (error && (error.code === "PGRST204" || error.code === "42703")) {
    ({ error } = await supabase.from("receptionist_configs").update(base).eq("organization_id", org.id));
  }
  if (error) redirect(`${CALLS}?error=failed#emails`);
  redirect(`${CALLS}?saved=emails#emails`);
}

const SMART = "/dashboard/settings/smart";
const HOLD_SOUNDS = ["music", "nasheed_1", "nasheed_2", "silence"];



// Smart features: one form per card, each says which card it is.
export async function saveSmart(formData: FormData) {
  const { supabase, org } = await manager(formData, SMART);
  const card = String(formData.get("card") ?? "");
  const on = (name: string) => formData.get(name) === "1";
  const text = (name: string, max: number) => String(formData.get(name) ?? "").replace(/\s+/g, " ").trim().slice(0, max);
  let changes: Record<string, unknown> | null = null;
  if (card === "listen") changes = { live_listen: on("live_listen") };
  if (card === "briefing") changes = { morning_briefing: on("morning_briefing") };
  if (card === "hours") {
    const n = (name: string) => Math.round(Number(formData.get(name)));
    const raw = [n("team_call_from"), n("team_call_until"), n("ai_call_from"), n("ai_call_until")];
    if (!raw.every(Number.isFinite)) redirect(`${SMART}?error=call_hours#hours`);
    // Times picked the wrong way round are put right instead of refused.
    const team = fixRange(raw[0], raw[1], 0, 24);
    const ai = fixRange(raw[2], raw[3], 8, 21);
    changes = { team_call_from: team[0], team_call_until: team[1], ai_call_from: ai[0], ai_call_until: ai[1] };
  }
  if (card === "orders") changes = { orders_enabled: on("orders_enabled"), order_instructions: String(formData.get("order_instructions") ?? "").trim().slice(0, 1500) };
  if (card === "sound") {
    const pick = String(formData.get("background_sound") ?? "off");
    changes = { background_sound: ["off", "office", "busy"].includes(pick) ? pick : "off" };
  }
  if (card === "hold") {
    const pick = String(formData.get("hold_sound") ?? "music");
    changes = { hold_sound: HOLD_SOUNDS.includes(pick) ? pick : "music" };
  }
  if (card === "prayer") changes = { prayer_city: text("prayer_city", 80), prayer_country: text("prayer_country", 80) };
  if (card === "revenue") {
    const dollars = Number(String(formData.get("job_value") ?? "").replace(/[$,\s]/g, ""));
    const rate = Number(formData.get("close_rate"));
    if (!Number.isFinite(dollars) || dollars < 0 || dollars > 100000 || !Number.isFinite(rate) || rate < 0 || rate > 100) {
      redirect(`${SMART}?error=numbers#revenue`);
    }
    changes = { job_value_cents: Math.round(dollars * 100), close_rate: Math.round(rate) };
  }
  if (!changes) redirect(`${SMART}?error=failed`);
  const { error } = await supabase
    .from("receptionist_configs")
    .update({ ...changes, updated_at: new Date().toISOString() })
    .eq("organization_id", org.id);
  if (error) redirect(`${SMART}?error=failed#${card}`);
  revalidatePath("/dashboard", "layout");
  redirect(`${SMART}?saved=smart#${card}`);
}

// The whole week of one schedule in one save (the week editor on the Hours tab). Each day holds
// zero, one or two time ranges. The schedule's old rows are replaced only once everything checks.
export async function saveWeek(formData: FormData) {
  const { supabase, org } = await manager(formData, HOURS);
  const label = String(formData.get("label") ?? "").trim().slice(0, 40);
  const oldLabel = String(formData.get("old_label") ?? "").trim().slice(0, 40) || label;
  let days: unknown;
  try {
    days = JSON.parse(String(formData.get("days") ?? "[]"));
  } catch {
    redirect(`${HOURS}?error=hours`);
  }
  if (!label || !Array.isArray(days) || days.length !== 7) redirect(`${HOURS}?error=hours`);
  const rows: Array<{ organization_id: string; label: string; weekday: number; opens: string; closes: string }> = [];
  for (let weekday = 0; weekday < 7; weekday++) {
    const ranges = (days as unknown[])[weekday];
    if (!Array.isArray(ranges) || ranges.length > 2) redirect(`${HOURS}?error=hours`);
    for (const r of ranges as Array<{ opens?: unknown; closes?: unknown }>) {
      const opens = String(r?.opens ?? "");
      const closes = String(r?.closes ?? "");
      if (!TIME.test(opens) || !TIME.test(closes) || opens >= closes) redirect(`${HOURS}?error=hours&tab=${encodeURIComponent(label)}`);
      rows.push({ organization_id: org.id, label, weekday, opens, closes });
    }
  }
  const { error: delError } = await supabase.from("hours_windows").delete().eq("organization_id", org.id).eq("label", oldLabel);
  if (delError) redirect(`${HOURS}?error=failed`);
  if (rows.length) {
    const { error } = await supabase.from("hours_windows").insert(rows);
    if (error) redirect(`${HOURS}?error=failed`);
  }
  refresh();
  redirect(`${HOURS}?saved=hours&tab=${encodeURIComponent(label)}`);
}

// Removes a whole schedule (all its days).
export async function deleteSchedule(formData: FormData) {
  const { supabase, org } = await manager(formData, HOURS);
  const label = String(formData.get("label") ?? "").trim().slice(0, 40);
  if (label) await supabase.from("hours_windows").delete().eq("organization_id", org.id).eq("label", label);
  refresh();
  redirect(`${HOURS}?saved=hours`);
}
