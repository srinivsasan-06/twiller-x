"use client";

import React from "react";
import { useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import AppShell from "@/components/layout/AppShell";
import TweetCard from "@/components/TweetCard";
import TweetComposer from "@/components/TweetComposer";
import { Spinner, ErrorBanner } from "@/components/ui/TwUI";
import api, { getApiError } from "@/lib/api";

export default function TweetDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [data, setData] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");

  const load = React.useCallback(() => {
    api.get(`/api/tweets/${id}`).then((r) => setData(r.data)).catch((e) => setError(getApiError(e))).finally(() => setLoading(false));
  }, [id]);

  React.useEffect(() => { load(); }, [load]);

  return (
    <AppShell header={
      <div className="h-[53px] flex items-center gap-6 px-4">
        <button onClick={() => router.back()} aria-label="Back"><ArrowLeft className="h-5 w-5" /></button>
        <h1 className="text-xl font-bold">Post</h1>
      </div>
    }>
      <ErrorBanner message={error} />
      {loading ? <div className="py-16 flex justify-center"><Spinner size={32} /></div> : data && (
        <>
          <TweetCard tweet={data.tweet} onChanged={load} compact />
          <div className="border-b border-[#2F3336] px-4 py-3">
            <TweetComposer replyTo={data.tweet._id} onDone={load} placeholder="Post your reply" />
          </div>
          {data.replies?.map((r: any) => <TweetCard key={r._id} tweet={r} onChanged={load} compact />)}
        </>
      )}
    </AppShell>
  );
}
