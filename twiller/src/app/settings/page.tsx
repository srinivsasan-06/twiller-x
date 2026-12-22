"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import { ChevronRight, LogOut } from "lucide-react";
import AppShell from "@/components/layout/AppShell";
import { Avatar, PrimaryButton, ErrorBanner, SuccessBanner } from "@/components/ui/TwUI";
import { useAuth } from "@/context/AuthContext";
import api, { getApiError } from "@/lib/api";

const LINKS = [
  { href: "/settings/security", key: "security" },
  { href: "/settings/login-history", key: "loginHistory" },
  { href: "/settings/notifications", key: "notificationPrefs" },
  { href: "/settings/language", key: "languagePrefs" },
];

export default function SettingsPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user, updateProfile, logout } = useAuth();
  const [form, setForm] = React.useState({ displayName: "", bio: "", location: "", website: "", phone: "" });
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const [success, setSuccess] = React.useState("");

  React.useEffect(() => {
    if (user) setForm({ displayName: user.displayName || "", bio: user.bio || "", location: user.location || "", website: user.website || "", phone: user.phone || "" });
  }, [user]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(""); setSuccess("");
    try {
      await updateProfile(form);
      if (form.phone !== (user?.phone || "")) await api.patch("/api/users/me/phone", { phone: form.phone });
      setSuccess(t("common.success"));
    } catch (err) { setError(getApiError(err)); } finally { setBusy(false); }
  };

  return (
    <AppShell header={<div className="h-[53px] flex items-center px-4"><h1 className="text-xl font-bold">{t("settings.title")}</h1></div>}>
      <div className="p-4 max-w-xl">
        <ErrorBanner message={error} />
        <SuccessBanner message={success} />
        <form onSubmit={save} className="space-y-3 mb-6">
          <div className="flex items-center gap-3">
            <Avatar src={user?.avatar} name={user?.displayName} size={64} />
            <div className="text-sm text-[#71767B]">@{user?.username}<br />{user?.email}</div>
          </div>
          <input value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} placeholder={t("auth.displayName")} className="w-full h-11 rounded-lg bg-[#16181C] border border-[#2F3336] px-3 outline-none focus:border-[#1D9BF0]" />
          <textarea value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} rows={3} placeholder={t("settings.bio")} className="w-full rounded-lg bg-[#16181C] border border-[#2F3336] p-3 outline-none focus:border-[#1D9BF0] resize-none" />
          <input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder={t("settings.location")} className="w-full h-11 rounded-lg bg-[#16181C] border border-[#2F3336] px-3 outline-none focus:border-[#1D9BF0]" />
          <input value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} placeholder={t("settings.website")} className="w-full h-11 rounded-lg bg-[#16181C] border border-[#2F3336] px-3 outline-none focus:border-[#1D9BF0]" />
          <div className="flex gap-2">
            <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder={`${t("settings.phone")} (+91…)`} className="flex-1 h-11 rounded-lg bg-[#16181C] border border-[#2F3336] px-3 outline-none focus:border-[#1D9BF0]" />
          </div>
          <PrimaryButton type="submit" disabled={busy}>{t("settings.save")}</PrimaryButton>
        </form>

        <nav className="border-t border-[#2F3336]">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="flex items-center justify-between px-1 py-4 border-b border-[#2F3336] hover:bg-[#0A0A0A]">
              <span className="font-semibold">{t(`settings.${l.key}`)}</span>
              <ChevronRight className="h-5 w-5 text-[#71767B]" />
            </Link>
          ))}
        </nav>

        <button onClick={async () => { await logout(); router.push("/login"); }} className="mt-4 w-full flex items-center justify-center gap-2 rounded-full border border-[#F4212E] text-[#F4212E] font-bold py-2.5 hover:bg-[#F4212E]/10">
          <LogOut className="h-4 w-4" />{t("nav.logout")}
        </button>
      </div>
    </AppShell>
  );
}
