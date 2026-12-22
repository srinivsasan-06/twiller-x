"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/context/AuthContext";
import { getApiError } from "@/lib/api";
import { OtpDialog } from "@/components/OtpDialog";
import { TwillerLogo, PrimaryButton, ErrorBanner, Spinner } from "@/components/ui/TwUI";

export default function RegisterPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const { signup, verifyLoginOtp } = useAuth();
  const [form, setForm] = React.useState({ email: "", username: "", displayName: "", password: "", phone: "" });
  const [otpOpen, setOtpOpen] = React.useState(false);
  const [otpDestination, setOtpDestination] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      const res = await signup(form);
      if (res?.requiresOtp) {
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
        <h1 className="text-3xl font-bold mb-6">{t("auth.registerTitle")}</h1>
        <ErrorBanner message={error} />
        <form onSubmit={submit} className="space-y-4">
          <input value={form.displayName} onChange={set("displayName")} placeholder={t("auth.displayName")} className="w-full h-12 rounded-lg bg-[#16181C] border border-[#2F3336] px-4 outline-none focus:border-[#1D9BF0]" />
          <input value={form.email} onChange={set("email")} type="email" placeholder={t("auth.email")} className="w-full h-12 rounded-lg bg-[#16181C] border border-[#2F3336] px-4 outline-none focus:border-[#1D9BF0]" />
          <input value={form.username} onChange={set("username")} placeholder={t("auth.username")} className="w-full h-12 rounded-lg bg-[#16181C] border border-[#2F3336] px-4 outline-none focus:border-[#1D9BF0]" />
          <input value={form.phone} onChange={set("phone")} placeholder={`${t("auth.phone")} (optional)`} className="w-full h-12 rounded-lg bg-[#16181C] border border-[#2F3336] px-4 outline-none focus:border-[#1D9BF0]" />
          <input type="password" value={form.password} onChange={set("password")} placeholder={`${t("auth.password")} (min 8)`} className="w-full h-12 rounded-lg bg-[#16181C] border border-[#2F3336] px-4 outline-none focus:border-[#1D9BF0]" />
          <PrimaryButton type="submit" disabled={busy || !form.email || !form.username || !form.displayName || form.password.length < 8} className="w-full h-12">
            {busy ? <Spinner size={18} /> : t("auth.createAccount")}
          </PrimaryButton>
        </form>
        <p className="text-sm text-[#71767B] mt-6 text-center">
          {t("auth.alreadyHave")} <Link href="/login" className="tw-link font-bold">{t("auth.signIn")}</Link>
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
          try { await verifyLoginOtp(form.email, code); router.push("/home"); }
          catch (err) { setError(getApiError(err)); }
          finally { setBusy(false); }
        }}
      />
    </div>
  );
}
