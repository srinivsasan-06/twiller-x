"use client";

import React from "react";
import Link from "next/link";
import { useTranslation } from "react-i18next";
import { Bell, UserPlus, Heart, MessageCircle, Repeat2 } from "lucide-react";
import AppShell from "@/components/layout/AppShell";
import { Avatar, Spinner } from "@/components/ui/TwUI";
import api from "@/lib/api";

const TYPE_ICON: any = { like: Heart, reply: MessageCircle, repost: Repeat2, follow: UserPlus, keyword: Bell };

export default function NotificationsPage() {
  const { t } = useTranslation();
  const [items, setItems] = React.useState<any[]>([]);
  const [unread, setUnread] = React.useState(0);
  const [prefs, setPrefs] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(true);

  const load = React.useCallback(() => {
    api.get("/api/notifications").then((r) => { setItems(r.data.items); setUnread(r.data.unreadCount); }).finally(() => setLoading(false));
    api.get("/api/notifications/preferences").then((r) => setPrefs(r.data.preferences)).catch(() => {});
  }, []);

  React.useEffect(() => { load(); }, [load]);
  React.useEffect(() => {
    const h = () => load();
    window.addEventListener("twiller:notification-refresh", h);
    return () => window.removeEventListener("twiller:notification-refresh", h);
  }, [load]);

  const markAll = async () => { await api.post("/api/notifications/read"); load(); };
  const togglePref = async (key: string, val: boolean) => {
    const r = await api.patch("/api/notifications/preferences", { [key]: val });
    setPrefs(r.data.preferences);
  };

  return (
    <AppShell
      header={
        <div className="h-[53px] flex items-center justify-between px-4">
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-bold">{t("notifications.title")}</h1>
            {unread > 0 && <span className="text-xs text-[#1D9BF0]">{unread} new</span>}
          </div>
          <button onClick={markAll} className="text-sm tw-link">{t("notifications.markAllRead")}</button>
        </div>
      }
    >
      {prefs && (
        <div className="px-4 py-3 border-b border-[#2F3336] space-y-2">
          <Toggle label={t("notifications.cricket")} checked={prefs.cricketNotifications} onChange={(v) => togglePref("cricketNotifications", v)} />
          <Toggle label={t("notifications.science")} checked={prefs.scienceNotifications} onChange={(v) => togglePref("scienceNotifications", v)} />
          <Toggle label={t("notifications.enableBrowser")} checked={prefs.browserNotifications} onChange={(v) => {
            if (v && "Notification" in window && Notification.permission !== "granted") {
              window.dispatchEvent(new Event("twiller:request-notification-permission"));
            }
            togglePref("browserNotifications", v);
          }} />
          <p className="text-[11px] text-[#71767B]">{t("notifications.permissionStatus")}: {
            typeof window !== "undefined" && "Notification" in window ? Notification.permission : "unsupported"
          }</p>
        </div>
      )}
      {loading ? <div className="py-16 flex justify-center"><Spinner size={32} /></div> :
        items.length === 0 ? <div className="py-16 text-center text-[#71767B]">{t("notifications.empty")}</div> :
        items.map((n) => {
          const Icon = TYPE_ICON[n.type] || Bell;
          return (
            <Link key={n._id} href={n.link || "/home"} onClick={() => !n.read && api.post("/api/notifications/read", { id: n._id }).catch(() => {})}
              className={`flex gap-3 px-4 py-4 border-b border-[#2F3336] hover:bg-[#0A0A0A] ${!n.read ? "bg-[#1D9BF0]/5" : ""}`}>
              <Icon className="h-6 w-6 text-[#1D9BF0] mt-0.5 shrink-0" />
              <div className="min-w-0">
                {n.actor && <Avatar src={n.actor.avatar} name={n.actor.displayName} size={24} />}
                <p className="text-[15px] mt-1">{n.title}</p>
                {n.body && <p className="text-sm text-[#71767B]">{n.body}</p>}
              </div>
            </Link>
          );
        })}
    </AppShell>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center justify-between text-sm cursor-pointer">
      {label}
      <input type="checkbox" checked={Boolean(checked)} onChange={(e) => onChange(e.target.checked)} className="accent-[#1D9BF0] w-4 h-4" />
    </label>
  );
}
