"use client";

import React, { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import { io } from "socket.io-client";
import AppShell from "@/components/layout/AppShell";
import TweetComposer from "@/components/TweetComposer";
import TweetCard from "@/components/TweetCard";
import { Spinner, ErrorBanner } from "@/components/ui/TwUI";
import api, { SOCKET_URL, getApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

export default function HomeDashboard() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><Spinner size={32} /></div>}>
      <HomeDashboardInner />
    </Suspense>
  );
}

function HomeDashboardInner() {
  const { t } = useTranslation();
  const searchParams = useSearchParams();
  const { token, user } = useAuth();
  const [tab, setTab] = React.useState<"forYou" | "following">("forYou");
  const [items, setItems] = React.useState<any[]>([]);
  const [cursor, setCursor] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [loadingMore, setLoadingMore] = React.useState(false);
  const [error, setError] = React.useState("");
  const [composerOpen, setComposerOpen] = React.useState(searchParams.get("compose") === "1");

  const load = React.useCallback(async (c?: string | null) => {
    try {
      const r = await api.get("/api/tweets", { params: { tab, limit: 30, ...(c ? { cursor: c } : {}) } });
      setItems((prev) => c ? [...prev, ...r.data.items] : r.data.items);
      setCursor(r.data.nextCursor);
      setError("");
    } catch (e) { setError(getApiError(e)); } finally { setLoading(false); setLoadingMore(false); }
  }, [tab]);

  React.useEffect(() => { setLoading(true); load(null); }, [load]);

  React.useEffect(() => {
    const onCreated = () => load(null);
    window.addEventListener("twiller:tweet-created", onCreated);
    return () => window.removeEventListener("twiller:tweet-created", onCreated);
  }, [load]);

  React.useEffect(() => {
    if (!token) return;
    const socket = io(SOCKET_URL, { auth: { token }, transports: ["polling", "websocket"] });
    socket.on("tweet:new", (tweet: any) => {
      setItems((prev) => prev.some((x) => x._id === tweet._id) ? prev : [tweet, ...prev]);
    });
    return () => { socket.disconnect(); };
  }, [token]);

  return (
    <AppShell
      composerOpen={composerOpen}
      onComposerChange={setComposerOpen}
      header={
        <div className="h-[53px] flex items-center">
          <div className="flex w-full h-full">
            {(["forYou", "following"] as const).map((key) => (
              <button key={key} onClick={() => setTab(key)} className="flex-1 h-full hover:bg-[#181818] relative text-[15px] font-bold">
                {t(`feed.${key}`)}
                {tab === key && <span className="absolute bottom-0 left-1/2 -translate-x-1/2 h-1 w-14 rounded-full bg-[#1D9BF0]" />}
              </button>
            ))}
          </div>
        </div>
      }
    >
      <div className="border-b border-[#2F3336] px-4 py-3">
        <TweetComposer />
      </div>
      <ErrorBanner message={error} />
      {loading ? (
        <div className="py-16 flex justify-center"><Spinner size={32} /></div>
      ) : items.length === 0 ? (
        <div className="py-16 text-center text-[#71767B]">{t("feed.noTweets")}</div>
      ) : (
        <>
          {items.map((tw) => <TweetCard key={tw._id} tweet={tw} onChanged={() => load(null)} />)}
          {cursor && (
            <div className="p-4 text-center">
              <button disabled={loadingMore} onClick={() => { setLoadingMore(true); load(cursor); }} className="rounded-full border border-[#2F3336] px-6 py-2 text-sm font-bold hover:bg-[#181818]">
                {loadingMore ? <Spinner size={16} /> : "Load more"}
              </button>
            </div>
          )}
        </>
      )}
    </AppShell>
  );
}
