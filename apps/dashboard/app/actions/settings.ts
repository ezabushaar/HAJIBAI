"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { greetingProblem } from "@/lib/core/greeting";
import { canManage, requireOrg, supabaseServer } from "@/lib/supabase/server";

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const where = (formData: FormData) => (formData.get("from") === "onboarding" ? "/onboarding" : "/dashboard/settings");

async function manager(formData: FormData) {
  const ctx = await requireOrg();
  if (!canManage(ctx.org.role)) redirect(`${where(formData)}?error=role`);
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
    const code = error.code === "23505" ? "exists" : error.code === "22023" || error.code === "23514" ? "input" : "failed";
    redirect(`/onboarding?error=${code}`);
  }
  refresh();
  redirect("/onboarding");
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
  redirect(where(formData));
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
  const { supabase, org } = await manager(formData);
  const question = String(formData.get("question") ?? "").trim().slice(0, 300);
  const answer = String(formData.get("answer") ?? "").trim().slice(0, 1000);
  if (question && answer) {
    // New answers start unapproved. The receptionist only uses approved ones.
    await supabase.from("knowledge_items").insert({ organization_id: org.id, question, answer, approved: false });
  }
  refresh();
}

export async function approveAnswer(formData: FormData) {
  const { supabase, user } = await manager(formData);
  await supabase
    .from("knowledge_items")
    .update({ approved: formData.get("approve") === "1", approved_by: user.id, updated_at: new Date().toISOString() })
    .eq("id", String(formData.get("id")));
  refresh();
}

export async function removeAnswer(formData: FormData) {
  const { supabase } = await manager(formData);
  await supabase.from("knowledge_items").delete().eq("id", String(formData.get("id")));
  refresh();
}

export async function addHours(formData: FormData) {
  const { supabase, org } = await manager(formData);
  const weekday = Number(formData.get("weekday"));
  const opens = String(formData.get("opens") ?? "");
  const closes = String(formData.get("closes") ?? "");
  const label = String(formData.get("label") ?? "").trim().slice(0, 40) || "Office";
  if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6 || !TIME.test(opens) || !TIME.test(closes) || opens >= closes) {
    redirect("/dashboard/settings?error=hours");
  }
  await supabase.from("hours_windows").insert({ organization_id: org.id, label, weekday, opens, closes });
  refresh();
}

export async function removeHours(formData: FormData) {
  const { supabase } = await manager(formData);
  await supabase.from("hours_windows").delete().eq("id", String(formData.get("id")));
  refresh();
}

export async function setMessageStatus(formData: FormData) {
  const { supabase } = await requireOrg();
  const status = String(formData.get("status"));
  if (!["new", "seen", "done"].includes(status)) return;
  // Row level security limits this to messages in the user's own organization.
  await supabase.from("messages").update({ status }).eq("id", String(formData.get("id")));
  revalidatePath("/dashboard", "layout");
}
