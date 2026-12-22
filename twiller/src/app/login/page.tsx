"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import api, { getApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { OtpDialog } from "@/components/OtpDialog";
import { TwillerLogo, PrimaryButton, ErrorBanner, Spinner, OutlineButton } from "@/components/ui/TwUI";

export default function LoginPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const { login, verifyLoginOtp, user, isLoading } = useAuth();
  const [identifier, setIdentifier] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [otpOpen, setOtpOpen] = React.useState(false);
  const [otpDestination, setOtpDestination] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");

  React.useEffect(() => { if (!isLoading && user) router.replace("/home"); }, [user, isLoading, router]);

  const doLogin = async (id: string, pw: string) => {
    const res = await login(id, pw);
    if (res.requiresOtp) {
      setOtpDestination(res.destination);
      setOtpOpen(true);
      return;
    }
    router.push("/home");
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError("");
    try { await doLogin(identifier, password); }
    catch (err) { setError(getApiError(err)); }
    finally { setBusy(false); }
  };

  const demoLogin = async () => {
    setBusy(true); setError("");
    try {
      const res = await login("demo@twillerx.local", "Demo@1234");
      if (res.requiresOtp) {
        try {
          const outbox = await api.get("/api/dev/outbox");
          const emails = outbox.data.emails || [];
          const otpMail = [...emails].reverse().find((m: any) =>
            m.to?.includes("demo@twillerx.local") && m.subject?.includes("(login)"));
          const code = otpMail?.text?.match(/(\d{6})/)?.[1];
          if (code) {
            await verifyLoginOtp("demo@twillerx.local", code);
            router.push("/home");
            return;
          }
        } catch {}
        setOtpDestination(res.destination);
        setOtpOpen(true);
        return;
      }
      router.push("/home");
    } catch (err) { setError(getApiError(err)); }
    finally { setBusy(false); }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="w-full max-w-[420px]">
        <div className="flex justify-center mb-8"><TwillerLogo size={40} /></div>
        <h1 className="text-3xl font-bold mb-6">{t("auth.loginTitle")}</h1>
        <ErrorBanner message={error} />
        <form onSubmit={submit} className="space-y-4">
          <input value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder={t("auth.email")} className="w-full h-12 rounded-lg bg-[#16181C] border border-[#2F3336] px-4 text-[#E7E9EA] outline-none focus:border-[#1D9BF0]" />
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder={t("auth.password")} className="w-full h-12 rounded-lg bg-[#16181C] border border-[#2F3336] px-4 text-[#E7E9EA] outline-none focus:border-[#1D9BF0]" />
          <Link href="/forgot-password" className="block text-sm tw-link">{t("auth.forgotPassword")}</Link>
          <PrimaryButton type="submit" disabled={busy || !identifier || !password} className="w-full h-12">
            {busy ? <Spinner size={18} /> : t("auth.signIn")}
          </PrimaryButton>
        </form>
        <div className="flex items-center gap-3 my-5 text-[#71767B] text-sm"><div className="flex-1 h-px bg-[#2F3336]" />{t("auth.or")}<div className="flex-1 h-px bg-[#2F3336]" /></div>
        <OutlineButton onClick={demoLogin} disabled={busy} className="w-full h-12">
          🚀 Demo: sign in as @twiller_demo
        </OutlineButton>
        <p className="text-xs text-[#71767B] mt-4 text-center">
          Dev-only: fills the email OTP from the local test transport.<br />
          Other browsers require email OTP; Microsoft Edge does not.
        </p>
        <p className="text-sm text-[#71767B] mt-6 text-center">
          {t("auth.dontHave")} <Link href="/register" className="tw-link font-bold">{t("auth.createAccount")}</Link>
        </p>
      </div>
      <OtpDialog
        open={otpOpen}
        onClose={() => setOtpOpen(false)}
        title={t("auth.otpRequired")}
        destination={otpDestination}
        loading={busy}
        error={error}
        onSubmit={async (code) => {
          setBusy(true); setError("");
          try { await verifyLoginOtp(identifier, code); router.push("/home"); }
          catch (err) { setError(getApiError(err)); }
          finally { setBusy(false); }
        }}
      />
    </div>
  );
}
