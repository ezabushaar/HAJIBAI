import { PageHeader } from "@/components/page";
import { ReceptionistTabs } from "@/components/receptionist-tabs";
import { HideOnSettingsPages } from "@/components/settings-tabs";
import { TestCall } from "@/components/test-call";
import { pill } from "@/components/ui";
import { getT } from "@/lib/i18n/server";
import { integrationStatus } from "@/lib/server/env";
import { requireOrg } from "@/lib/supabase/server";


export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  const { supabase } = await requireOrg();
  const { t, locale } = await getT();
  const { data: cfg } = await supabase.from("receptionist_configs").select("published, greeting").maybeSingle();
  // "Live" is only said when the phone service is really answering, not just because it is approved.
  const status = integrationStatus();
  const answering = status.voiceServiceLive;
  const published = !!cfg?.published;
  return (
    <div>
      <HideOnSettingsPages>
      <PageHeader
        actions={status.webTestCalls && cfg?.greeting ? <TestCall label={t("testCall.inBrowser")} locale={locale} /> : null}
        title={
          <>
            {t("settings.title")}
            {!published ? (
              <span className={pill.idle}>{t("common.draft")}</span>
            ) : answering ? (
              <span className={pill.live}>
                <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-teal-500" />
                {t("common.live")}
              </span>
            ) : (
              <span className={pill.warning}>{t("common.approvedNotAnswering")}</span>
            )}
          </>
        }
      >
        {t("settings.onlyApproved")}{" "}
        {!published ? t("settings.notLive") : answering ? t("settings.answering") : t("settings.serviceOff")}
      </PageHeader>
      <ReceptionistTabs />
      </HideOnSettingsPages>
      <div>{children}</div>
    </div>
  );
}
