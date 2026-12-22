"use client";

import React from "react";
import { useParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import { MapPin, CalendarDays, LinkIcon } from "lucide-react";
import AppShell from "@/components/layout/AppShell";
import TweetCard from "@/components/TweetCard";
import { Avatar, VerifiedBadge, Spinner, PrimaryButton, OutlineButton, ErrorBanner } from "@/components/ui/TwUI";
import api, { getApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

export default function ProfilePage() {
  const { t } = useTranslation();
  const { username } = useParams<{ username: string }>();
  const { user } = useAuth();
  const [data, setData] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  const load = React.useCallback(() => {
    setLoading(true);
    api.get(`/api/users/${username}`).then((r) => setData(r.data)).catch((e) => setError(getApiError(e))).finally(() => setLoading(false));
  }, [username]);

  React.useEffect(() => { load(); }, [load]);

  const toggleFollow = async () => {
    if (!data) return;
    setBusy(true);
    try {
      const r = await api.post(`/api/users/${data.user._id}/follow`);
      setData((d: any) => ({ ...d, following: r.data.following, followersCount: d.followersCount + (r.data.following ? 1 : -1) }));
    } catch (e) { setError(getApiError(e)); } finally { setBusy(false); }
  };

  const isMe = user && data && user.username === data.user.username;

  return (
    <AppShell header={<div className="h-[53px] flex items-center px-4"><h1 className="text-xl font-bold">{loading ? "…" : `@${data.user.username}`}</h1></div>}>
      <ErrorBanner message={error} />
      {loading ? <div className="py-16 flex justify-center"><Spinner size={32} /></div> : data && (
        <>
          {data.user.coverImage && <img src={data.user.coverImage} alt="" className="h-[180px] w-full object-cover" />}
          <div className="px-4 pb-3 relative">
            <div className="absolute -top-10 left-4 border-4 border-black rounded-full">
              <Avatar src={data.user.avatar} name={data.user.displayName} size={96} />
            </div>
            <div className="flex justify-end pt-3">
              {isMe ? <OutlineButton onClick={() => {}}>{t("settings.updateProfile")}</OutlineButton> :
                <PrimaryButton disabled={busy} onClick={toggleFollow}>{data.following ? "Following" : "Follow"}</PrimaryButton>}
            </div>
            <div className="mt-14">
              <div className="flex items-center gap-1.5">
                <h2 className="text-xl font-bold">{data.user.displayName}</h2>
                {data.user.verified && <VerifiedBadge />}
              </div>
              <p className="text-[#71767B]">@{data.user.username}</p>
              {data.user.bio && <p className="mt-3 text-[15px]">{data.user.bio}</p>}
              <div className="flex flex-wrap gap-x-5 gap-y-1 mt-3 text-sm text-[#71767B]">
                {data.user.location && <span className="flex items-center gap-1"><MapPin className="h-4 w-4" />{data.user.location}</span>}
                {data.user.website && <a href={data.user.website} target="_blank" className="flex items-center gap-1 tw-link"><LinkIcon className="h-4 w-4" />{data.user.website}</a>}
                <span className="flex items-center gap-1"><CalendarDays className="h-4 w-4" />Joined {new Date(data.user.createdAt || Date.now()).toLocaleDateString("en-US", { month: "long", year: "numeric" })}</span>
              </div>
              <div className="flex gap-5 mt-3 text-sm">
                <span><b>{data.followingCount}</b> <span className="text-[#71767B]">Following</span></span>
                <span><b>{data.followersCount}</b> <span className="text-[#71767B]">Followers</span></span>
              </div>
            </div>
          </div>
          <div className="border-b border-[#2F3336]" />
          {data.tweets.length === 0 ? <div className="py-16 text-center text-[#71767B]">{t("feed.noTweets")}</div> :
            data.tweets.map((tw: any) => <TweetCard key={tw._id} tweet={tw} onChanged={load} />)}
        </>
      )}
    </AppShell>
  );
}
