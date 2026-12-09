import { PageHeader } from "@/components/page";
import { ReceptionistTabs } from "@/components/receptionist-tabs";
import { TestCall } from "@/components/test-call";
import { pill } from "@/components/ui";
import { integrationStatus } from "@/lib/server/env";
import { requireOrg } from "@/lib/supabase/server";


export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  const { supabase } = await requireOrg();
  const { data: cfg } = await supabase.from("receptionist_configs").select("published, greeting").maybeSingle();
  // "Live" is only said when the phone service is really answering, not just because it is approved.
  const status = integrationStatus();
  const answering = status.voiceServiceLive;
  const published = !!cfg?.published;
  return (
    <div>
      <PageHeader
        actions={status.webTestCalls && cfg?.greeting ? <TestCall label="Test it in your browser" /> : null}
        title={
          <>
            Receptionist
            {!published ? (
              <span className={pill.idle}>Draft</span>
            ) : answering ? (
              <span className={pill.live}>
                <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-teal-500" />
                Live
              </span>
            ) : (
              <span className={pill.warning}>Approved, not answering yet</span>
            )}
          </>
        }
      >
        Callers only hear what you approved.{" "}
        {!published
          ? "Nothing is answered until you approve and go live."
          : answering
            ? "Your receptionist is answering calls."
            : "The phone service is not switched on yet, so calls to your number are not answered."}
      </PageHeader>
      <ReceptionistTabs />
      <div>{children}</div>
    </div>
  );
}
