"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import AppShell from "@/components/layout/AppShell";
import { Spinner, ErrorBanner, SuccessBanner } from "@/components/ui/TwUI";
import api, { getApiError } from "@/lib/api";

export default function SecurityPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const [sessions, setSessions] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [success, setSuccess] = React.useState("");

  const load = React.useCallback(() => {
    setLoading(true);
    api.get("/api/auth/sessions").then((r) => setSessions(r.data.items || [])).catch((e) => setError(getApiError(e))).finally(() => setLoading(false));
  }, []);

  React.useEffect(() => { load(); }, [load]);

  const revoke = async (sid: string) => {
    try { await api.delete(`/api/auth/sessions/${sid}`); setSuccess("Session revoked"); load(); }
    catch (e) { setError(getApiError(e)); }
  };

  return (
    <AppShell header={
      <div className="h-[53px] flex items-center gap-6 px-4">
        <button onClick={() => router.back()} aria-label="Back"><ArrowLeft className="h-5 w-5" /></button>
        <h1 className="text-xl font-bold">{t("settings.security")}</h1>
      </div>
    }>
      <div className="p-4 max-w-xl">
        <ErrorBanner message={error} />
        <SuccessBanner message={success} />
        <h2 className="font-bold mb-2">Active sessions</h2>
        {loading ? <Spinner size={24} /> : (
          <div className="space-y-2">
            {sessions.map((s) => (
              <div key={s.sessionId} className="rounded-xl border border-[#2F3336] p-3 flex items-center justify-between">
                <div className="text-sm">
                  <div className="font-bold">Session {s.sessionId.slice(0, 8)}…</div>
                  <div className="text-xs text-[#71767B]">Started {new Date(s.createdAt).toLocaleString()}</div>
                </div>
                <button onClick={() => revoke(s.sessionId)} className="text-xs font-bold text-[#F4212E] border border-[#F4212E] rounded-full px-3 py-1.5 hover:bg-[#F4212E]/10">Revoke</button>
              </div>
            ))}
            {sessions.length === 0 && <p className="text-sm text-[#71767B]">No active sessions.</p>}
          </div>
        )}
        <div className="mt-6 rounded-xl border border-[#2F3336] p-4 text-sm">
          <Link href="/forgot-password" className="tw-link font-bold">{t("reset.title")}</Link>
          <p className="text-[#71767B] mt-1">{t("reset.onePerDay")}</p>
        </div>
        <Link href="/settings" className="inline-block mt-4 tw-link text-sm">{t("common.back")}</Link>
      </div>
    </AppShell>
  );
}
