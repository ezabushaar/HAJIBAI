import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CallDetail, type CallFull } from "@/components/call-detail";
import { PrintButton } from "@/components/print-button";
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
    .select("id, caller_e164, started_at, duration_seconds, ended_reason, summary, tags, transcript, reply_ms")
    .eq("id", id)
    .maybeSingle();
  if (!call) notFound();
  return (
    <div className="max-w-3xl">
      <div className="mb-4 flex items-center justify-between gap-3 print:hidden">
        <Link href="/dashboard/calls" className={`${link} text-sm`}>All calls</Link>
        <PrintButton label="Print or save as PDF" />
      </div>
      <CallDetail call={call as CallFull} headingLevel={1} />
    </div>
  );
}
