import Link from "next/link";
import { notFound } from "next/navigation";
import { CallDetail, type CallFull } from "@/components/call-detail";
import { link } from "@/components/ui";
import { getT } from "@/lib/i18n/server";
import { adminDb } from "@/lib/server/admin-db";
import { requireOrg } from "@/lib/supabase/server";
import { CheckCall } from "@/components/check-call";
import { callsToCheck } from "@/lib/server/review";

export async function generateMetadata() {
  return { title: (await getT()).t("calls.one") };
}

// A call on its own page, for links that are shared or bookmarked.
export default async function CallPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase } = await requireOrg();
  const { t, locale } = await getT();
  // Row level security limits this to the signed-in user's own organization.
  const { data: call } = await supabase
    .from("calls")
    .select("id, caller_e164, started_at, duration_seconds, ended_reason, summary, transcript")
    .eq("id", id)
    .maybeSingle();
  if (!call) notFound();
  const toCheck = await callsToCheck(supabase);
  // A recording, when the owner records calls: a link that works for 10 minutes. The call row was
  // already checked against the member's organization above, and the file path is the call's own.
  const rec = (await supabase.from("calls").select("recording_path").eq("id", id).maybeSingle()).data as { recording_path?: string | null } | null;
  let audio: string | null = null;
  if (rec?.recording_path) {
    const signed = await adminDb().storage.from("recordings").createSignedUrl(rec.recording_path, 600);
    audio = signed.data?.signedUrl ?? null;
  }
  return (
    <div className="max-w-3xl">
      <Link href="/dashboard/calls" className={`${link} mb-4 inline-block text-sm`}>{t("calls.all")}</Link>
      {toCheck.has(call.id) ? <CheckCall id={call.id} reason={toCheck.get(call.id) ?? ""} locale={locale} /> : null}
      {audio ? (
        <div className="mb-4">
          <p className="mb-1 text-sm font-medium">{t("calls.recording")}</p>
          <audio controls preload="none" src={audio} className="w-full" />
        </div>
      ) : null}
      <CallDetail call={call as CallFull} headingLevel={1} locale={locale} />
    </div>
  );
}
