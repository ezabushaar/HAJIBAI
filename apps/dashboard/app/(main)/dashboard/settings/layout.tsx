import { PageHeader } from "@/components/page";
import { ReceptionistTabs } from "@/components/receptionist-tabs";
import { HideOnSettingsPages } from "@/components/settings-tabs";
import { TestCall } from "@/components/test-call";
import { pill } from "@/components/ui";
import { getT } from "@/lib/i18n/server";
import { integrationStatus } from "@/lib/server/env";
import { requireOrg } from "@/lib/supabase/server";
import { loadSetup } from "@/lib/setup";
import { loadReceptionistStatus } from "@/lib/server/receptionist-status";


export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  const { supabase } = await requireOrg();
  const { t, locale } = await getT();
  const [{ data: cfg }, setup] = await Promise.all([
    supabase.from("receptionist_configs").select("published, greeting").maybeSingle(),
    loadSetup(supabase),
  ]);
  // One truthful status everywhere (lib/core/status.ts): "Live" only from the agent's own check-ins.
  const status = integrationStatus();
  const rs = await loadReceptionistStatus(supabase, setup);
  const answering = rs.state === "live";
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
              <span className={pill.idle}>{t(`nav.status.${rs.state}`)}</span>
            )}
          </>
        }
      >
        {t("settings.onlyApproved")}{" "}
        {!published ? t("settings.notLive") : answering ? t("settings.answering") : t(`home.state.${rs.state === "unknown" ? "unknownSub" : rs.state === "setup" ? "setupSub" : "activatingSub"}`)}
      </PageHeader>
      <ReceptionistTabs />
      </HideOnSettingsPages>
      <div>{children}</div>
    </div>
  );
}
