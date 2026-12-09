"use server";

import { parseIds } from "@/lib/core/lists";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { noteToPieces } from "@/lib/core/site-reader";
import { featureOn } from "@/lib/server/platform";
import { readWebsite } from "@/lib/server/site-fetch";
import { canManage, requireOrg } from "@/lib/supabase/server";

const PAGE = "/dashboard/knowledge";

async function manager(page = PAGE) {
  const ctx = await requireOrg();
  if (!canManage(ctx.org.role)) redirect(`${page}?error=role`);
  return ctx;
}

const refresh = () => revalidatePath("/dashboard", "layout");
// The database refuses once an organization holds its ceiling of sources or pieces.
const saveError = (code: string | undefined) => (code === "23514" ? "knowledge_full" : "failed");

// Read the organization's website and store what was found. Everything starts unapproved.
export async function readSite(formData: FormData) {
  // Setup starts with the website, so this can be sent from the setup page too. It goes back there.
  const page = formData.get("from") === "onboarding" ? "/onboarding" : PAGE;
  const { supabase, org } = await manager(page);
  if (formData.get("mine") !== "on") redirect(`${page}?error=site_mine`);
  if (!(await featureOn(supabase, org.id, "website_import"))) redirect(`${page}?error=feature_off`);
  const { data: allowed } = await supabase.rpc("rate_limit_hit", { p_action: "site_read" });
  if (!allowed) redirect(`${page}?error=rate`);

  const result = await readWebsite(String(formData.get("url") ?? ""));
  if (!result.ok) redirect(`${page}?error=site_${result.problem}`);

  const { error } = await supabase.rpc("save_knowledge_source", {
    p_org: org.id,
    p_kind: "website",
    p_title: result.title,
    p_url: result.url,
    p_items: result.pieces,
    p_approve: false,
  });
  if (error) redirect(`${page}?error=${saveError(error.code)}`);
  refresh();
  if (page === "/onboarding") revalidatePath("/onboarding");
  redirect(page === PAGE ? `${PAGE}?read=${result.pages}#website` : `/onboarding?read=${result.pages}`);
}

// A note the owner typed or pasted: a price list, a policy, directions.
export async function addNote(formData: FormData) {
  const { supabase, org } = await manager();
  const title = String(formData.get("title") ?? "").trim().slice(0, 120);
  const pieces = noteToPieces(title, String(formData.get("text") ?? "").slice(0, 40_000));
  if (!title || !pieces.length) redirect(`${PAGE}?error=note`);
  const { error } = await supabase.rpc("save_knowledge_source", {
    p_org: org.id,
    p_kind: "note",
    p_title: title,
    p_url: null,
    p_items: pieces,
    p_approve: formData.get("intent") === "approve",
  });
  if (error) redirect(`${PAGE}?error=${saveError(error.code)}`);
  refresh();
  redirect(`${PAGE}#notes`);
}

// Approve or withdraw: a whole source, one page of it, or one piece. Row level security keeps
// every one of these inside the signed-in user's own organization.
export async function setApproval(formData: FormData) {
  const { supabase, user } = await manager();
  const approved = formData.get("approve") === "1";
  const change = { approved, approved_by: approved ? user.id : null, updated_at: new Date().toISOString() };
  const piece = String(formData.get("piece") ?? "");
  const source = String(formData.get("source") ?? "");
  const page = formData.get("page");
  if (piece) await supabase.from("knowledge_items").update(change).eq("id", piece);
  else if (source && typeof page === "string") await supabase.from("knowledge_items").update(change).eq("source_id", source).eq("source", page);
  else if (source) await supabase.from("knowledge_items").update(change).eq("source_id", source);
  refresh();
}

export async function removePiece(formData: FormData) {
  const { supabase } = await manager();
  await supabase.from("knowledge_items").delete().eq("id", String(formData.get("piece")));
  refresh();
}

// The weekly read of a website, on or off.
export async function setAutoRefresh(formData: FormData) {
  const { supabase, org } = await manager();
  await supabase
    .from("knowledge_sources")
    .update({ auto_refresh: formData.get("on") === "true" })
    .eq("organization_id", org.id)
    .eq("id", String(formData.get("source")));
  refresh();
  redirect(`${PAGE}#website`);
}

export async function removeSource(formData: FormData) {
  const { supabase } = await manager();
  await supabase.from("knowledge_sources").delete().eq("id", String(formData.get("source")));
  refresh();
}

// The owner answers a question the receptionist could not. Writing the answer is the approval.
export async function answerGap(formData: FormData) {
  const { supabase, user, org } = await manager();
  const id = String(formData.get("gap") ?? "");
  const answer = String(formData.get("answer") ?? "").trim().slice(0, 1000);
  const { data: gap } = await supabase.from("knowledge_gaps").select("id, question").eq("id", id).maybeSingle();
  if (!gap || !answer) redirect(`${PAGE}?error=answer`);
  const { error } = await supabase.from("knowledge_items").insert({
    organization_id: org.id,
    question: String(gap.question).slice(0, 300),
    answer,
    approved: true,
    approved_by: user.id,
    source: "answered from a caller's question",
  });
  if (error) redirect(`${PAGE}?error=${saveError(error.code)}`);
  // The same question asked in other words is answered by the same reply.
  const ids = parseIds([gap.id, ...formData.getAll("also")]);
  await supabase.from("knowledge_gaps").update({ status: "answered" }).in("id", ids);
  refresh();
}

export async function dismissGap(formData: FormData) {
  const { supabase } = await manager();
  const ids = parseIds(formData.getAll("gap"));
  if (ids.length) await supabase.from("knowledge_gaps").update({ status: "dismissed" }).in("id", ids);
  refresh();
}
