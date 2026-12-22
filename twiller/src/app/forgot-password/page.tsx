"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import api, { getApiError } from "@/lib/api";
import { OtpDialog } from "@/components/OtpDialog";
import { TwillerLogo, PrimaryButton, ErrorBanner, Spinner, SuccessBanner } from "@/components/ui/TwUI";

export default function ForgotPasswordPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const [step, setStep] = React.useState<"identifier" | "reset">("identifier");
  const [identifier, setIdentifier] = React.useState("");
  const [resetToken, setResetToken] = React.useState("");
  const [otpOpen, setOtpOpen] = React.useState(false);
  const [otpDestination, setOtpDestination] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [generated, setGenerated] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const [success, setSuccess] = React.useState("");

  const requestCode = async () => {
    setBusy(true); setError(""); setSuccess("");
    try {
      const r = await api.post("/api/auth/forgot-password", { identifier });
      setOtpDestination(r.data.destination);
      setOtpOpen(true);
      setSuccess(r.data.message);
    } catch (e) { setError(getApiError(e)); } finally { setBusy(false); }
  };

  const finish = async (generate: boolean) => {
    setBusy(true); setError("");
    try {
      const r = await api.post("/api/auth/reset-password", {
        resetToken,
        ...(generate ? { generate: true } : { newPassword: password }),
      });
      setGenerated(r.data.generatedPassword || "");
      setSuccess(t("reset.success"));
      setTimeout(() => router.push("/login"), 1500);
    } catch (e) { setError(getApiError(e)); } finally { setBusy(false); }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="w-full max-w-[420px]">
        <div className="flex justify-center mb-8"><TwillerLogo size={40} /></div>
        <h1 className="text-3xl font-bold mb-2">{t("reset.title")}</h1>
        <p className="text-[#71767B] text-sm mb-6">{t("reset.subtitle")}</p>
        <ErrorBanner message={error} />
        <SuccessBanner message={success} />

        {step === "identifier" ? (
          <div className="space-y-4">
            <input value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder={t("auth.email")} className="w-full h-12 rounded-lg bg-[#16181C] border border-[#2F3336] px-4 outline-none focus:border-[#1D9BF0]" />
            <PrimaryButton onClick={requestCode} disabled={busy || !identifier} className="w-full h-12">
              {busy ? <Spinner size={18} /> : t("reset.sendCode")}
            </PrimaryButton>
            <p className="text-xs text-[#71767B]">{t("reset.onePerDay")}</p>
          </div>
        ) : (
          <div className="space-y-4">
            {generated ? (
              <div className="rounded-xl border border-[#00BA7C] p-4">
                <p className="text-sm text-[#71767B] mb-2">Generated password (copy it now):</p>
                <code className="block text-lg font-mono select-all break-all">{generated}</code>
              </div>
            ) : (
              <>
                <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder={t("reset.newPassword")} className="w-full h-12 rounded-lg bg-[#16181C] border border-[#2F3336] px-4 outline-none focus:border-[#1D9BF0]" />
                <PrimaryButton onClick={() => finish(false)} disabled={busy || password.length < 8} className="w-full h-12">
                  {busy ? <Spinner size={18} /> : t("reset.saveNewPassword")}
                </PrimaryButton>
                <div className="flex items-center gap-3 text-[#71767B] text-sm"><div className="flex-1 h-px bg-[#2F3336]" />OR<div className="flex-1 h-px bg-[#2F3336]" /></div>
                <PrimaryButton onClick={() => finish(true)} disabled={busy} className="w-full h-12 bg-[#16181C] text-[#E7E9EA] border border-[#2F3336] hover:bg-[#181818]">
                  {t("reset.generatePassword")}
                </PrimaryButton>
              </>
            )}
          </div>
        )}

        <Link href="/login" className="block text-center text-sm tw-link mt-6">{t("reset.backToLogin")}</Link>
      </div>

      <OtpDialog
        open={otpOpen}
        onClose={() => setOtpOpen(false)}
        title={t("auth.verifyOtp")}
        destination={otpDestination}
        loading={busy}
        error={error}
        onSubmit={async (code) => {
          setBusy(true); setError("");
          try {
            const r = await api.post("/api/auth/verify-reset-otp", { identifier, code });
            setResetToken(r.data.resetToken);
            setStep("reset");
            setOtpOpen(false);
          } catch (e) { setError(getApiError(e)); } finally { setBusy(false); }
        }}
      />
    </div>
  );
}
