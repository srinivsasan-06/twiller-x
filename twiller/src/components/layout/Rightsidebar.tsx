"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import { Search, MoreHorizontal, Clock, X } from "lucide-react";
import api from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Avatar, Spinner, VerifiedBadge } from "../ui/TwUI";

const PLAN_ACCENTS: Record<string, string> = {
  free: "#71767B",
  bronze: "#CD7F32",
  silver: "#C0C0C0",
  gold: "#FFD700",
};

export default function RightSidebar() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user, usage } = useAuth();
  const [query, setQuery] = React.useState("");
  const [focused, setFocused] = React.useState(false);
  const [userResults, setUserResults] = React.useState<any[]>([]);
  const [recent, setRecent] = React.useState<string[]>([]);
  const [trends, setTrends] = React.useState<any[]>([]);
  const [suggestions, setSuggestions] = React.useState<any[]>([]);
  const [news, setNews] = React.useState<any[]>([]);
  const [plans, setPlans] = React.useState<any[]>([]);
  const [windowInfo, setWindowInfo] = React.useState<any>(null);

  React.useEffect(() => {
    api.get("/api/tweets/trending").then((r) => setTrends(r.data.items || [])).catch(() => {});
    api.get("/api/users/suggestions").then((r) => setSuggestions(r.data.items || [])).catch(() => {});
    api.get("/api/users/news").then((r) => setNews(r.data.items || [])).catch(() => {});
    api.get("/api/subscriptions/plans").then((r) => {
      setPlans(r.data.items || []);
      setWindowInfo(r.data.paymentWindow);
    }).catch(() => {});
    try {
      setRecent(JSON.parse(localStorage.getItem("twiller_recent_searches") || "[]"));
    } catch {}
  }, [user]);

  React.useEffect(() => {
    if (!query.trim()) {
      setUserResults([]);
      return;
    }
    const timer = setTimeout(() => {
      api.get("/api/users/search", { params: { q: query.trim() } })
        .then((r) => setUserResults(r.data.users || []))
        .catch(() => {});
    }, 250);
    return () => clearTimeout(timer);
  }, [query]);

  const submitSearch = (term: string) => {
    const q = term.trim();
    if (!q) return;
    const next = [q, ...recent.filter((x) => x !== q)].slice(0, 5);
    setRecent(next);
    localStorage.setItem("twiller_recent_searches", JSON.stringify(next));
    router.push(`/explore?q=${encodeURIComponent(q)}`);
    setFocused(false);
  };

  const toggleFollow = async (id: string) => {
    try {
      const res = await api.post(`/api/users/${id}/follow`);
      setSuggestions((prev) => prev.map((u) => (u._id === id ? { ...u, following: res.data.following } : u)));
    } catch {}
  };

  return (
    <aside className="w-[350px] py-2 pl-6 pr-2 sticky top-0 h-screen overflow-y-auto tw-scroll">
      <div className="relative mb-4">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-[#71767B]" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setTimeout(() => setFocused(false), 180)}
          onKeyDown={(e) => { if (e.key === "Enter") submitSearch(query); }}
          placeholder={t("right.searchPlaceholder")}
          className="w-full h-11 rounded-full bg-[#16181C] border border-transparent focus:border-[#1D9BF0] pl-12 pr-4 text-sm text-[#E7E9EA] placeholder-[#71767B] outline-none"
        />
        {focused && (query || recent.length > 0) && (
          <div className="absolute top-12 left-0 right-0 z-20 rounded-xl border border-[#2F3336] bg-black py-1 shadow-lg">
            {query ? (
              <>
                <button onMouseDown={() => submitSearch(query)} className="w-full text-left px-4 py-2.5 hover:bg-[#181818] text-sm font-semibold">
                  {t("right.search")}: “{query}”
                </button>
                {userResults.map((u) => (
                  <button key={u._id} onMouseDown={() => router.push(`/profile/${u.username}`)} className="w-full flex items-center gap-3 px-4 py-2 hover:bg-[#181818] text-left">
                    <Avatar src={u.avatar} name={u.displayName} size={32} />
                    <div className="min-w-0">
                      <div className="text-sm font-bold truncate flex items-center gap-1">{u.displayName}{u.verified && <VerifiedBadge />}</div>
                      <div className="text-xs text-[#71767B] truncate">@{u.username}</div>
                    </div>
                  </button>
                ))}
              </>
            ) : (
              <>
                <div className="px-4 py-2 text-sm font-bold">{t("right.recentSearches")}</div>
                {recent.map((r) => (
                  <button key={r} onMouseDown={() => submitSearch(r)} className="w-full flex items-center justify-between px-4 py-2 hover:bg-[#181818] text-sm text-left">
                    <span className="flex items-center gap-3"><Clock className="h-4 w-4 text-[#71767B]" />{r}</span>
                    <X
                      className="h-4 w-4 text-[#71767B]"
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        const next = recent.filter((x) => x !== r);
                        setRecent(next);
                        localStorage.setItem("twiller_recent_searches", JSON.stringify(next));
                      }}
                    />
                  </button>
                ))}
              </>
            )}
          </div>
        )}
      </div>

      <section className="rounded-2xl border border-[#2F3336] overflow-hidden mb-4">
        <div className="p-4">
          <h3 className="text-[20px] font-bold mb-1">{t("right.subscribePremium")}</h3>
          <p className="text-[#71767B] text-[13px] mb-3">Unlock more daily posts with a subscription.</p>
          <div className="grid grid-cols-2 gap-2 mb-3">
            {plans.map((p) => (
              <div key={p.key} className="rounded-lg border border-[#2F3336] px-2.5 py-2 flex items-center justify-between">
                <span className="text-xs font-semibold flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: PLAN_ACCENTS[p.key] || "#71767B" }} />
                  {t(`plans.${p.key}`)}
                </span>
                <span className="text-[11px] text-[#71767B]">
                  {p.tweetLimit >= 1000000 ? "∞" : p.tweetLimit}/day
                </span>
              </div>
            ))}
          </div>
          {usage && (
            <div className="text-xs text-[#71767B] mb-3 flex justify-between">
              <span>{t("right.currentPlan")}: <b className="text-[#E7E9EA]">{usage.planName}</b></span>
              <span>{t("right.remainingAllowance")}: <b className="text-[#E7E9EA]">{usage.unlimited ? t("plans.unlimited") : usage.remaining}</b></span>
            </div>
          )}
          {windowInfo && !windowInfo.allowed && (
            <p className="text-[11px] text-[#F4212E] mb-3">{t("plans.paymentRestricted")}</p>
          )}
          <Link href="/premium" className="inline-flex">
            <button className="rounded-full bg-[#EFF3F4] text-[#0F1419] font-bold px-5 py-2 text-sm hover:bg-[#D7DBDC]">
              {t("right.upgradeNow")}
            </button>
          </Link>
        </div>
      </section>

      <section className="rounded-2xl border border-[#2F3336] overflow-hidden mb-4">
        <div className="px-4 pt-3 pb-1">
          <h3 className="text-[20px] font-bold">{t("right.todaysNews")}</h3>
          <p className="text-[11px] text-[#71767B] mt-0.5">{t("right.sampleContent")}</p>
        </div>
        {news.map((n) => (
          <Link key={n.id} href="/explore" className="block px-4 py-3 hover:bg-[#181818] border-b border-[#2F3336] last:border-0">
            <div className="text-[11px] text-[#71767B] flex justify-between">
              <span>{n.category}</span><span>{new Date(n.timestamp).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}</span>
            </div>
            <div className="text-sm font-semibold leading-snug mt-1">{n.headline}</div>
            <div className="text-[11px] text-[#1D9BF0] mt-1">{n.relatedPosts} {t("right.posts")}</div>
          </Link>
        ))}
      </section>

      <section className="rounded-2xl border border-[#2F3336] overflow-hidden mb-4">
        <h3 className="text-[20px] font-bold px-4 pt-3 pb-2">{t("right.whatsHappening")}</h3>
        {trends.length === 0 ? <div className="px-4 pb-3 text-sm text-[#71767B]"><Spinner size={16} /></div> : trends.map((tr) => (
          <Link key={tr.hashtag} href={`/explore?q=${encodeURIComponent("#" + tr.hashtag)}`} className="flex items-center justify-between px-4 py-3 hover:bg-[#181818]">
            <div>
              <div className="text-[11px] text-[#71767B]">{tr.category}</div>
              <div className="text-sm font-bold">#{tr.hashtag}</div>
              <div className="text-xs text-[#71767B]">{tr.posts} {t("right.posts")}</div>
            </div>
            <MoreHorizontal className="h-4 w-4 text-[#71767B]" />
          </Link>
        ))}
      </section>

      <section className="rounded-2xl border border-[#2F3336] overflow-hidden mb-4">
        <h3 className="text-[20px] font-bold px-4 pt-3 pb-2">{t("right.whoToFollow")}</h3>
        {suggestions.map((u) => (
          <div key={u._id} className="flex items-center justify-between gap-2 px-4 py-3 hover:bg-[#181818]">
            <Link href={`/profile/${u.username}`} className="flex items-center gap-3 min-w-0">
              <Avatar src={u.avatar} name={u.displayName} size={40} />
              <div className="min-w-0">
                <div className="text-sm font-bold truncate flex items-center gap-1">{u.displayName}{u.verified && <VerifiedBadge />}</div>
                <div className="text-xs text-[#71767B] truncate">@{u.username}</div>
              </div>
            </Link>
            <button
              onClick={() => toggleFollow(u._id)}
              className="rounded-full bg-[#EFF3F4] text-[#0F1419] font-bold px-4 py-1.5 text-sm hover:bg-[#D7DBDC] shrink-0"
            >
              {t("right.follow")}
            </button>
          </div>
        ))}
      </section>

      <div className="px-4 pb-6 text-xs text-[#71767B] leading-relaxed">
        © 2026 Twiller X · Demo content clearly identified · Browser & device detection is not a strong security boundary.
      </div>
    </aside>
  );
}
