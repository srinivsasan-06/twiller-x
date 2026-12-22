"use client";

import React, { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import AppShell from "@/components/layout/AppShell";
import TweetCard from "@/components/TweetCard";
import { Spinner } from "@/components/ui/TwUI";
import api from "@/lib/api";

export default function ExplorePage() {
  return (
    <Suspense fallback={<div className="py-16 flex justify-center"><Spinner size={32} /></div>}>
      <ExploreInner />
    </Suspense>
  );
}

function ExploreInner() {
  const { t } = useTranslation();
  const params = useSearchParams();
  const q = params.get("q") || "";
  const [items, setItems] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    setLoading(true);
    api.get("/api/tweets", { params: q.startsWith("#") ? { hashtag: q.slice(1) } : { q: q || undefined, limit: 30 } })
      .then((r) => setItems(r.data.items || []))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, [q]);

  return (
    <AppShell header={<div className="h-[53px] flex items-center px-4"><h1 className="text-xl font-bold">{q ? `# ${q.replace(/^#/, "")}` : t("nav.explore")}</h1></div>}>
      {loading ? <div className="py-16 flex justify-center"><Spinner size={32} /></div> :
        items.length === 0 ? <div className="py-16 text-center text-[#71767B]">{t("feed.noTweets")}</div> :
        items.map((tw) => <TweetCard key={tw._id} tweet={tw} />)}
    </AppShell>
  );
}
