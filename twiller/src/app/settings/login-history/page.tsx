"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import AppShell from "@/components/layout/AppShell";
import { Spinner, ErrorBanner, SuccessBanner, PrimaryButton } from "@/components/ui/TwUI";
import api, { getApiError } from "@/lib/api";

export default function LoginHistoryPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const [items, setItems] = React.useState<any[]>([]);
  const [disclaimer, setDisclaimer] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [success, setSuccess] = React.useState("");

  const load = React.useCallback(() => {
    setLoading(true);
    api.get("/api/auth/login-history").then((r) => { setItems(r.data.items); setDisclaimer(r.data.detectionDisclaimer); })
      .catch((e) => setError(getApiError(e))).finally(() => setLoading(false));
  }, []);

  React.useEffect(() => { load(); }, [load]);

  const revoke = async (sessionId: string) => {
    try { await api.delete(`/api/auth/sessions/${sessionId}`); setSuccess("Session revoked"); load(); }
    catch (e) { setError(getApiError(e)); }
  };

  return (
    <AppShell header={
      <div className="h-[53px] flex items-center gap-6 px-4">
        <button onClick={() => router.back()} aria-label="Back"><ArrowLeft className="h-5 w-5" /></button>
        <h1 className="text-xl font-bold">{t("settings.loginHistory")}</h1>
      </div>
    }>
      <div className="p-4">
        <ErrorBanner message={error} />
        <SuccessBanner message={success} />
        {disclaimer && <p className="text-[11px] text-[#71767B] border border-[#2F3336] rounded-lg p-3 mb-4">{disclaimer}</p>}
        {loading ? <div className="py-16 flex justify-center"><Spinner size={32} /></div> : (
          <div className="space-y-2">
            {items.map((i) => (
              <div key={i._id} className="rounded-xl border border-[#2F3336] p-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-bold flex items-center gap-2">
                    {i.browser} {i.browserVersion} on {i.os} · {i.device}
                    {i.current && <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#1D9BF0] text-white">{t("settings.currentSession")}</span>}
                  </div>
                  <div className="text-xs text-[#71767B] truncate">{i.ip} · {new Date(i.loginAt).toLocaleString()} · {i.authMethod}</div>
                </div>
                {!i.current && !i.loggedOutAt && (
                  <button onClick={() => revoke(i.sessionId)} className="text-xs font-bold text-[#F4212E] border border-[#F4212E] rounded-full px-3 py-1.5 hover:bg-[#F4212E]/10 shrink-0">
                    {t("settings.logoutSession")}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
        <Link href="/settings" className="inline-block mt-4 tw-link text-sm">{t("common.back")}</Link>
      </div>
    </AppShell>
  );
}
