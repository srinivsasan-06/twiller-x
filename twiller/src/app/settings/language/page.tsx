"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import AppShell from "@/components/layout/AppShell";
import { ErrorBanner, SuccessBanner, Spinner } from "@/components/ui/TwUI";
import { OtpDialog } from "@/components/OtpDialog";
import { LANGUAGES, setAppLanguage } from "@/lib/i18n";
import api, { getApiError } from "@/lib/api";

export default function LanguageSettingsPage() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const [current, setCurrent] = React.useState("en");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const [success, setSuccess] = React.useState("");
  const [otpOpen, setOtpOpen] = React.useState(false);
  const [otpInfo, setOtpInfo] = React.useState<any>({ destination: "", language: "", channel: "" });

  React.useEffect(() => {
    api.get("/api/language/current").then((r) => { setCurrent(r.data.language); }).catch(() => {});
  }, []);

  const choose = async (code: string) => {
    if (code === current) return;
    setBusy(true); setError(""); setSuccess("");
    try {
      const r = await api.post("/api/language/send-otp", { language: code });
      setOtpInfo({ destination: r.data.destination, language: code, channel: r.data.channel });
      setOtpOpen(true);
    } catch (e) { setError(getApiError(e)); } finally { setBusy(false); }
  };

  return (
    <AppShell header={
      <div className="h-[53px] flex items-center gap-6 px-4">
        <button onClick={() => router.back()} aria-label="Back"><ArrowLeft className="h-5 w-5" /></button>
        <h1 className="text-xl font-bold">{t("language.title")}</h1>
      </div>
    }>
      <div className="p-4 max-w-xl">
        <ErrorBanner message={error} />
        <SuccessBanner message={success} />
        <p className="text-sm text-[#71767B] mb-4">{t("language.verifyToApply")}</p>
        <div className="space-y-2">
          {LANGUAGES.map((l) => (
            <button key={l.code} disabled={busy} onClick={() => choose(l.code)}
              className={`w-full flex items-center justify-between px-4 py-3.5 rounded-xl border text-left disabled:opacity-50 ${current === l.code ? "border-[#1D9BF0] bg-[#1D9BF0]/10" : "border-[#2F3336] hover:bg-[#181818]"}`}>
              <div>
                <div className="font-bold">{l.native} <span className="text-[#71767B] font-normal">({l.name})</span></div>
                <div className="text-xs text-[#71767B]">Verify via {l.channel === "email" ? "email OTP" : "SMS OTP"}</div>
              </div>
              {current === l.code && <Check className="h-5 w-5 text-[#1D9BF0]" />}
            </button>
          ))}
        </div>
        <Link href="/settings" className="inline-block mt-4 tw-link text-sm">{t("common.back")}</Link>
      </div>

      <OtpDialog
        open={otpOpen}
        onClose={() => setOtpOpen(false)}
        title={`Verify ${otpInfo.language.toUpperCase()}`}
        destination={otpInfo.destination}
        loading={busy}
        error={error}
        onSubmit={async (code) => {
          setBusy(true); setError(""); setSuccess("");
          try {
            const r = await api.post("/api/language/verify-otp", { language: otpInfo.language, code });
            setSuccess(t("language.applied"));
            setOtpOpen(false);
            setAppLanguage(r.data.language);
            setCurrent(r.data.language);
            i18n.changeLanguage(r.data.language);
          } catch (e) {
            const msg = getApiError(e);
            setError(msg);
            if (msg.includes("previous language retained")) setOtpOpen(false);
          } finally { setBusy(false); }
        }}
      />
    </AppShell>
  );
}
