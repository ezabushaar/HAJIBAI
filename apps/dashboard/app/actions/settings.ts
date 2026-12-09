"use server";

import { parseIds } from "@/lib/core/lists";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { toE164 } from "@/lib/core/phone";
import { greetingProblem } from "@/lib/core/greeting";
import { isTimeZone } from "@/lib/core/timezone";
import { holidayByKey } from "@/lib/core/holidays";
import { isPersona, isSpeed } from "@/lib/core/personas";
import { isVoice } from "@/lib/core/voices";
import { canManage, requireOrg, supabaseServer } from "@/lib/supabase/server";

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
  const { error } = await supabase.rpc("create_organization", {
    p_name: String(formData.get("name") ?? ""),
    p_business_type: String(formData.get("business_type") ?? "other"),
    p_timezone: String(formData.get("timezone") ?? ""),
  });
  if (error) {
    const code = error.code === "55000" ? "signups_closed" : error.code === "23505" ? "exists" : error.code === "22023" || error.code === "23514" ? "input" : "failed";
    redirect(`/onboarding?error=${code}`);
  }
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

// Holiday presets: each ticked holiday becomes a closed day for every schedule. The date is worked
// out again here from the holiday's key, so nothing typed in the browser sets it.
export async function addHolidays(formData: FormData) {
  const { supabase, org } = await manager(formData, HOURS);
  const picked = [...new Set(formData.getAll("holiday").map(String))].slice(0, 40);
  const holidays = picked.map(holidayByKey).filter((h): h is NonNullable<typeof h> => !!h);
  if (!holidays.length) redirect(`${HOURS}?error=holiday`);
  const { data: existing } = await supabase
    .from("schedule_exceptions")
    .select("on_date")
    .eq("organization_id", org.id)
    .eq("label", "")
    .in("on_date", holidays.map((h) => h.date));
  const taken = new Set((existing ?? []).map((r) => String(r.on_date)));
  const rows = holidays
    .filter((h) => !taken.has(h.date))
    .map((h) => ({
      organization_id: org.id,
      on_date: h.date,
      label: "",
      closed: true,
      note: h.estimated ? `${h.name} (estimated date)` : h.name,
      greeting: "",
    }));
  if (rows.length) {
    const { error } = await supabase.from("schedule_exceptions").insert(rows);
    if (error) redirect(`${HOURS}?error=failed`);
  }
  refresh();
  redirect(`${HOURS}?saved=holidays`);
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
  const { supabase } = await requireOrg();
  const status = String(formData.get("status"));
  if (!["new", "seen", "done"].includes(status)) return;
  // Row level security limits this to messages in the user's own organization.
  await supabase.from("messages").update({ status }).eq("id", String(formData.get("id")));
  revalidatePath("/dashboard", "layout");
}

// Marks many messages at once. Row level security still limits it to the user's organization.
export async function bulkMessages(formData: FormData) {
  const { supabase } = await requireOrg();
  const status = String(formData.get("status"));
  const ids = parseIds(formData.getAll("id"));
  if (!["seen", "done"].includes(status) || !ids.length) return;
  await supabase.from("messages").update({ status }).in("id", ids);
  revalidatePath("/dashboard", "layout");
}

// The receptionist speaks English, Arabic, or both (following the caller). Anything else means both.
function parseLanguages(raw: FormDataEntryValue | null): string[] {
  const value = String(raw ?? "");
  return value === "en" ? ["en"] : value === "ar" ? ["ar"] : ["en", "ar"];
}

// How calls are handled: transcripts, silence, length, goodbye, the after-hours greeting, the
// language choice and the words speech recognition should expect.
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
      languages: parseLanguages(formData.get("languages")),
      vocabulary: String(formData.get("vocabulary") ?? "").trim().slice(0, 1000),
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
  const on = formData.get("email_alerts") === "1";
  const { error } = await supabase.from("receptionist_configs").update({ email_alerts: on, updated_at: new Date().toISOString() }).eq("organization_id", org.id);
  if (error) redirect(`${CALLS}?error=failed#emails`);
  redirect(`${CALLS}?saved=${on ? "emails_on" : "emails_off"}#emails`);
}

const SMART = "/dashboard/settings/smart";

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
    const tf = n("team_call_from"), tu = n("team_call_until"), af = n("ai_call_from"), au = n("ai_call_until");
    const ok =
      [tf, tu, af, au].every(Number.isFinite) && tf >= 0 && tu <= 24 && tf < tu && af >= 8 && au <= 21 && af < au;
    if (!ok) redirect(`${SMART}?error=call_hours#hours`);
    changes = { team_call_from: tf, team_call_until: tu, ai_call_from: af, ai_call_until: au };
  }
  if (card === "orders") changes = { orders_enabled: on("orders_enabled"), order_instructions: String(formData.get("order_instructions") ?? "").trim().slice(0, 1500) };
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
