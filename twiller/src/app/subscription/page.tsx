"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import AppShell from "@/components/layout/AppShell";
import { PrimaryButton, ErrorBanner, Spinner } from "@/components/ui/TwUI";
import api, { getApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

export default function SubscriptionPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const { refreshUsage } = useAuth();
  const [data, setData] = React.useState<any>(null);
  const [error, setError] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  const load = React.useCallback(() => {
    api.get("/api/subscriptions/current").then((r) => setData(r.data)).catch((e) => setError(getApiError(e)));
  }, []);

  React.useEffect(() => { load(); }, [load]);

  const downgrade = async (planKey: string) => {
    setBusy(true); setError("");
    try { await api.post("/api/subscriptions/downgrade", { planKey }); await load(); await refreshUsage(); }
    catch (e) { setError(getApiError(e)); } finally { setBusy(false); }
  };

  return (
    <AppShell header={<div className="h-[53px] flex items-center px-4"><h1 className="text-xl font-bold">{t("plans.currentSubscription")}</h1></div>}>
      <div className="p-4">
        <ErrorBanner message={error} />
        {!data ? <div className="py-16 flex justify-center"><Spinner size={32} /></div> : (
          <div className="space-y-4">
            <div className="rounded-2xl border border-[#2F3336] p-4">
              <div className="text-sm text-[#71767B]">{t("plans.activePlan")}</div>
              <div className="text-2xl font-bold">{t(`plans.${data.usage.planKey}`)}</div>
              <div className="text-sm text-[#71767B] mt-1">
                {data.usage.unlimited ? t("plans.unlimited") : `${data.usage.used}/${data.usage.limit} used today`} · {t("plans.expiry")}: {data.subscription?.expiresAt ? new Date(data.subscription.expiresAt).toLocaleString() : "—"}
              </div>
            </div>
            <div className="flex gap-2 flex-wrap">
              {["free", "bronze", "silver"].filter((k) => k !== data.usage.planKey).map((k) => (
                <button key={k} disabled={busy} onClick={() => downgrade(k)} className="rounded-full border border-[#2F3336] px-5 py-2 text-sm font-bold hover:bg-[#181818] disabled:opacity-50">
                  {t("plans.downgrade")} → {t(`plans.${k}`)}
                </button>
              ))}
              <button onClick={() => router.push("/premium")} className="rounded-full bg-[#1D9BF0] text-white px-5 py-2 text-sm font-bold">{t("plans.upgrade")}</button>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
