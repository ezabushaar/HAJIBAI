import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CallDetail, type CallFull } from "@/components/call-detail";
import { link } from "@/components/ui";
import { requireOrg } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Call" };

// A call on its own page, for links that are shared or bookmarked.
export default async function CallPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase } = await requireOrg();
  // Row level security limits this to the signed-in user's own organization.
  const { data: call } = await supabase
    .from("calls")
    .select("id, caller_e164, started_at, duration_seconds, ended_reason, summary, transcript")
    .eq("id", id)
    .maybeSingle();
  if (!call) notFound();
  return (
    <div className="max-w-3xl">
      <Link href="/dashboard/calls" className={`${link} mb-4 inline-block text-sm`}>All calls</Link>
      <CallDetail call={call as CallFull} headingLevel={1} />
    </div>
  );
}
