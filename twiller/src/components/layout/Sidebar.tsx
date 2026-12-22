"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import {
  Home, Search, Bell, Users, Mail, Phone, Bookmark, UsersRound,
  Crown, CreditCard, History, User, Settings, Languages, MoreHorizontal,
  LogOut, Feather,
} from "lucide-react";
import { Avatar, TwillerLogo } from "../ui/TwUI";
import { useAuth } from "@/context/AuthContext";
import api from "@/lib/api";

const NAV = [
  { key: "home", href: "/home", icon: Home },
  { key: "explore", href: "/explore", icon: Search },
  { key: "notifications", href: "/notifications", icon: Bell },
  { key: "follow", href: "/follow", icon: Users },
  { key: "chat", href: "/messages", icon: Mail },
  { key: "calls", href: "/calls", icon: Phone },
  { key: "bookmarks", href: "/bookmarks", icon: Bookmark },
  { key: "communities", href: "/communities", icon: UsersRound },
  { key: "premium", href: "/premium", icon: Crown },
  { key: "subscription", href: "/subscription", icon: CreditCard },
  { key: "history", href: "/history", icon: History },
  { key: "profile", href: "/profile", icon: User },
  { key: "settings", href: "/settings", icon: Settings },
  { key: "language", href: "/settings/language", icon: Languages },
  { key: "more", href: "/settings/security", icon: MoreHorizontal },
];

export default function Sidebar({ compact = false, onPost }: { compact?: boolean; onPost?: () => void }) {
  const { t } = useTranslation();
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [unread, setUnread] = React.useState(0);

  React.useEffect(() => {
    if (!user) return;
    api.get("/api/notifications").then((r) => setUnread(r.data.unreadCount || 0)).catch(() => {});
    const onRefresh = () => api.get("/api/notifications").then((r) => setUnread(r.data.unreadCount || 0)).catch(() => {});
    window.addEventListener("twiller:notification-refresh", onRefresh);
    return () => window.removeEventListener("twiller:notification-refresh", onRefresh);
  }, [user, pathname]);

  const profileHref = user ? `/profile/${user.username}` : "/login";

  return (
    <aside className={`h-screen sticky top-0 flex flex-col bg-black border-r border-[#2F3336] ${compact ? "w-[72px] items-center" : "w-[275px]"}`}>
      <div className={compact ? "py-4" : "px-5 py-4"}>
        <Link href="/home" aria-label="Twiller X">
          {compact ? <span className="text-3xl font-bold text-[#E7E9EA]">𝕏</span> : <TwillerLogo />}
        </Link>
      </div>

      <nav className="flex-1 overflow-y-auto tw-scroll px-2 pb-3">
        <ul className="space-y-0.5">
          {NAV.map((item) => {
            const href = item.key === "profile" ? profileHref : item.href;
            const active = pathname === href || (item.key === "settings" && pathname.startsWith("/settings") && pathname !== "/settings/language");
            return (
              <li key={item.key}>
                <Link
                  href={href}
                  title={t(`nav.${item.key}`)}
                  className={`flex items-center ${compact ? "justify-center p-3.5" : "gap-5 px-4 py-3"} rounded-full transition-colors hover:bg-[#181818] text-[20px] ${
                    active ? "font-bold text-[#E7E9EA]" : "font-normal text-[#E7E9EA]"
                  }`}
                >
                  <span className="relative">
                    <item.icon className="h-[26px] w-[26px] stroke-[1.8]" />
                    {item.key === "notifications" && unread > 0 && (
                      <span className="absolute -top-1 -right-2 min-w-[18px] h-[18px] rounded-full bg-[#1D9BF0] text-[10px] font-bold text-white flex items-center justify-center px-1">
                        {unread > 9 ? "9+" : unread}
                      </span>
                    )}
                  </span>
                  {!compact && <span>{t(`nav.${item.key}`)}</span>}
                </Link>
              </li>
            );
          })}
        </ul>

        <div className={compact ? "mt-4 flex justify-center" : "mt-4 px-3"}>
          <button
            onClick={() => (onPost ? onPost() : router.push("/home?compose=1"))}
            className="rounded-full bg-[#EFF3F4] text-[#0F1419] font-bold hover:bg-[#D7DBDC] transition-colors flex items-center justify-center"
            style={compact ? { width: 48, height: 48 } : { width: "100%", height: 52, fontSize: 17 }}
            aria-label={t("nav.post")}
          >
            {compact ? <Feather className="h-6 w-6" /> : t("nav.post")}
          </button>
        </div>
      </nav>

      {user && (
        <div className={`relative border-t border-[#2F3336] ${compact ? "p-2 flex justify-center" : "p-3"}`}>
          {menuOpen && !compact && (
            <div className="absolute bottom-[76px] left-2 right-2 rounded-xl border border-[#2F3336] bg-black shadow-lg z-20 py-1">
              <Link href="/settings" className="block px-4 py-2.5 hover:bg-[#181818] text-sm" onClick={() => setMenuOpen(false)}>
                {t("nav.settings")}
              </Link>
              <Link href="/settings/login-history" className="block px-4 py-2.5 hover:bg-[#181818] text-sm" onClick={() => setMenuOpen(false)}>
                {t("settings.loginHistory")}
              </Link>
              <Link href="/settings/language" className="block px-4 py-2.5 hover:bg-[#181818] text-sm" onClick={() => setMenuOpen(false)}>
                {t("nav.language")}
              </Link>
              <button
                onClick={async () => { await logout(); router.push("/login"); }}
                className="w-full text-left px-4 py-2.5 hover:bg-[#181818] text-sm text-[#F4212E] border-t border-[#2F3336]"
              >
                {t("nav.logout")} @{user.username}
              </button>
            </div>
          )}
          <button
            onClick={() => setMenuOpen((v) => !v)}
            className={`w-full flex items-center rounded-full hover:bg-[#181818] ${compact ? "justify-center p-2" : "gap-3 p-2.5 text-left"}`}
            aria-label={t("nav.accountOptions")}
          >
            <Avatar src={user.avatar} name={user.displayName} size={40} />
            {!compact && (
              <>
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-[15px] truncate">{user.displayName}</div>
                  <div className="text-[#71767B] text-sm truncate">@{user.username}</div>
                </div>
                <MoreHorizontal className="h-5 w-5 text-[#71767B]" />
              </>
            )}
          </button>
        </div>
      )}
    </aside>
  );
}
