"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import AppShell from "@/components/layout/AppShell";
import { Spinner, ErrorBanner } from "@/components/ui/TwUI";
import api, { getApiError } from "@/lib/api";

export default function NotificationSettingsPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const [prefs, setPrefs] = React.useState<any>(null);
  const [error, setError] = React.useState("");
  const [perm, setPerm] = React.useState<string>("default");

  React.useEffect(() => {
    api.get("/api/notifications/preferences").then((r) => setPrefs(r.data.preferences)).catch((e) => setError(getApiError(e)));
    if (typeof window !== "undefined" && "Notification" in window) setPerm(Notification.permission);
  }, []);

  const update = async (key: string, val: boolean) => {
    setError("");
    try {
      const r = await api.patch("/api/notifications/preferences", { [key]: val });
      setPrefs(r.data.preferences);
      if (key === "browserNotifications" && val && "Notification" in window && Notification.permission !== "granted") {
        const res = await Notification.requestPermission();
        setPerm(res);
        await api.patch("/api/notifications/preferences", { permissionStatus: res, browserNotifications: res === "granted" });
      }
    } catch (e) { setError(getApiError(e)); }
  };

  const rows: Array<[string, string, boolean]> = prefs ? [
    [t("notifications.enableBrowser"), "browserNotifications", prefs.browserNotifications],
    [t("notifications.cricket"), "cricketNotifications", prefs.cricketNotifications],
    [t("notifications.science"), "scienceNotifications", prefs.scienceNotifications],
  ] : [];

  return (
    <AppShell header={
      <div className="h-[53px] flex items-center gap-6 px-4">
        <button onClick={() => router.back()} aria-label="Back"><ArrowLeft className="h-5 w-5" /></button>
        <h1 className="text-xl font-bold">{t("settings.notificationPrefs")}</h1>
      </div>
    }>
      <div className="p-4 max-w-xl">
        <ErrorBanner message={error} />
        {!prefs ? <div className="py-16 flex justify-center"><Spinner size={32} /></div> : (
          <div className="space-y-1">
            {rows.map(([label, key, checked]) => (
              <label key={key} className="flex items-center justify-between px-1 py-4 border-b border-[#2F3336] cursor-pointer">
                <span className="font-semibold">{label}</span>
                <input type="checkbox" checked={Boolean(checked)} onChange={(e) => update(key, e.target.checked)} className="w-5 h-5 accent-[#1D9BF0]" />
              </label>
            ))}
            <div className="px-1 py-4 text-sm text-[#71767B]">
              {t("notifications.permissionStatus")}: <b className={
                perm === "granted" ? "text-[#00BA7C]" : perm === "denied" ? "text-[#F4212E]" : "text-[#E7E9EA]"
              }>{t(`notifications.${perm === "default" ? "default" : perm}`)}</b>
            </div>
          </div>
        )}
        <Link href="/settings" className="inline-block mt-4 tw-link text-sm">{t("common.back")}</Link>
      </div>
    </AppShell>
  );
}
