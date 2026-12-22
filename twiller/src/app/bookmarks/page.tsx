"use client";

import React from "react";
import { useTranslation } from "react-i18next";
import AppShell from "@/components/layout/AppShell";
import TweetCard from "@/components/TweetCard";
import { Spinner } from "@/components/ui/TwUI";
import api from "@/lib/api";

export default function BookmarksPage() {
  const { t } = useTranslation();
  const [items, setItems] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    api.get("/api/tweets/bookmarks").then((r) => setItems(r.data.items || [])).finally(() => setLoading(false));
  }, []);

  return (
    <AppShell header={<div className="h-[53px] flex items-center px-4"><h1 className="text-xl font-bold">{t("nav.bookmarks")}</h1></div>}>
      {loading ? <div className="py-16 flex justify-center"><Spinner size={32} /></div> :
        items.length === 0 ? <div className="py-16 text-center text-[#71767B]">No bookmarks yet.</div> :
        items.map((tw) => <TweetCard key={tw._id} tweet={tw} />)}
    </AppShell>
  );
}
