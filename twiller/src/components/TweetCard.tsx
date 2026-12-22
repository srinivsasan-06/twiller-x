"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import {
  MessageCircle, Repeat2, Heart, BarChart2, Bookmark, Trash2, Quote,
  Link2, Pencil, Volume2, Play, Pause, ChevronDown,
} from "lucide-react";
import { Avatar, VerifiedBadge, formatCount, formatTime, Modal, PrimaryButton } from "./ui/TwUI";
import api, { getApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

function renderText(text: string) {
  const parts = text.split(/(#[\w\u0900-\u097F]+|@[a-zA-Z0-9_]+)/g);
  return parts.map((p, i) => {
    if (p.startsWith("#")) return <Link key={i} href={`/explore?q=${encodeURIComponent(p)}`} className="tw-hashtag">{p}</Link>;
    if (p.startsWith("@")) return <Link key={i} href={`/profile/${p.slice(1)}`} className="tw-hashtag">{p}</Link>;
    return <span key={i}>{p}</span>;
  });
}

function AudioPlayer({ src, caption }: { src: string; caption?: string }) {
  const audioRef = React.useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = React.useState(false);
  const [progress, setProgress] = React.useState(0);
  const [duration, setDuration] = React.useState(0);
  const [rate, setRate] = React.useState(1);
  const [volume, setVolume] = React.useState(1);

  React.useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    const onTime = () => { setProgress(a.currentTime); setDuration(a.duration || 0); };
    const onEnd = () => setPlaying(false);
    a.addEventListener("timeupdate", onTime);
    a.addEventListener("loadedmetadata", onTime);
    a.addEventListener("ended", onEnd);
    return () => { a.removeEventListener("timeupdate", onTime); a.removeEventListener("loadedmetadata", onTime); a.removeEventListener("ended", onEnd); };
  }, [src]);

  const toggle = () => {
    const a = audioRef.current; if (!a) return;
    if (playing) { a.pause(); setPlaying(false); } else { a.play(); setPlaying(true); }
  };

  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

  return (
    <div className="mt-3 rounded-2xl border border-[#2F3336] bg-[#0A0A0A] p-3" onClick={(e) => e.stopPropagation()}>
      <audio ref={audioRef} src={src.startsWith("http") ? src : `${api.defaults.baseURL}${src}`} preload="metadata" />
      <div className="flex items-center gap-3">
        <button onClick={toggle} className="h-10 w-10 rounded-full bg-[#1D9BF0] text-white flex items-center justify-center shrink-0" aria-label={playing ? "Pause" : "Play"}>
          {playing ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5 ml-0.5" />}
        </button>
        <div className="flex-1 min-w-0">
          <input type="range" min={0} max={duration || 1} value={progress} onChange={(e) => { if (audioRef.current) audioRef.current.currentTime = Number(e.target.value); }} className="w-full accent-[#1D9BF0]" />
          <div className="flex justify-between text-[11px] text-[#71767B]">
            <span>{fmt(progress)}</span><span>{fmt(duration)}</span>
          </div>
        </div>
        <select value={rate} onChange={(e) => { const v = Number(e.target.value); setRate(v); if (audioRef.current) audioRef.current.playbackRate = v; }} className="bg-[#16181C] border border-[#2F3336] rounded px-1.5 py-1 text-xs">
          {[0.75, 1, 1.25, 1.5, 2].map((r) => <option key={r} value={r}>{r}x</option>)}
        </select>
        <Volume2 className="h-4 w-4 text-[#71767B] hidden sm:block" />
        <input type="range" min={0} max={1} step={0.05} value={volume} onChange={(e) => { const v = Number(e.target.value); setVolume(v); if (audioRef.current) audioRef.current.volume = v; }} className="w-16 accent-[#1D9BF0] hidden sm:block" />
      </div>
      {caption && <p className="text-xs text-[#71767B] mt-2">{caption}</p>}
    </div>
  );
}

export default function TweetCard({ tweet, onChanged, compact = false }: { tweet: any; onChanged?: () => void; compact?: boolean }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [replyOpen, setReplyOpen] = React.useState(false);
  const [quoteOpen, setQuoteOpen] = React.useState(false);
  const [editOpen, setEditOpen] = React.useState(false);
  const [replyText, setReplyText] = React.useState("");
  const [quoteText, setQuoteText] = React.useState("");
  const [editText, setEditText] = React.useState(tweet.content || "");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");

  const me = user?._id === tweet.author?._id || user?._id === tweet.author;
  const author = typeof tweet.author === "object" ? tweet.author : { username: "user", displayName: "User" };

  const act = async (fn: () => Promise<any>) => {
    setBusy(true); setError("");
    try { await fn(); onChanged?.(); } catch (e) { setError(getApiError(e)); } finally { setBusy(false); }
  };

  const openTweet = () => { if (!compact) router.push(`/tweet/${tweet._id}`); };

  return (
    <article className={`px-4 py-3 hover:bg-[#0A0A0A] transition-colors border-b border-[#2F3336] ${compact ? "" : "cursor-pointer"}`} onClick={openTweet}>
      <div className="flex gap-3">
        <Link href={`/profile/${author.username}`} onClick={(e) => e.stopPropagation()}>
          <Avatar src={author.avatar} name={author.displayName} size={40} />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0 text-[15px]">
              <Link href={`/profile/${author.username}`} onClick={(e) => e.stopPropagation()} className="font-bold hover:underline truncate">{author.displayName}</Link>
              {author.verified && <VerifiedBadge />}
              <span className="text-[#71767B] truncate">@{author.username}</span>
              <span className="text-[#71767B]">·</span>
              <span className="text-[#71767B] shrink-0">{formatTime(tweet.timestamp || tweet.createdAt)}</span>
            </div>
            {me && (
              <div className="relative" onClick={(e) => e.stopPropagation()}>
                <button onClick={() => setMenuOpen((v) => !v)} className="p-1.5 rounded-full hover:bg-[#181818] text-[#71767B]"><ChevronDown className="h-4 w-4" /></button>
                {menuOpen && (
                  <div className="absolute right-0 top-8 bg-black border border-[#2F3336] rounded-xl z-20 min-w-[160px] py-1 shadow-lg">
                    <button onClick={() => { setEditText(tweet.content || ""); setEditOpen(true); setMenuOpen(false); }} className="w-full text-left px-4 py-2.5 hover:bg-[#181818] text-sm flex items-center gap-2"><Pencil className="h-4 w-4" />{t("feed.edit")}</button>
                    <button onClick={() => act(async () => { await api.delete(`/api/tweets/${tweet._id}`); })} className="w-full text-left px-4 py-2.5 hover:bg-[#181818] text-sm text-[#F4212E] flex items-center gap-2"><Trash2 className="h-4 w-4" />{t("feed.delete")}</button>
                  </div>
                )}
              </div>
            )}
          </div>

          {tweet.content && <p className="mt-1 text-[15px] leading-6 whitespace-pre-wrap break-words">{renderText(tweet.content)}</p>}

          {tweet.image && <img src={tweet.image} alt="" className="mt-3 rounded-2xl border border-[#2F3336] max-h-[510px] w-full object-cover" loading="lazy" />}
          {tweet.video && <video src={tweet.video} controls className="mt-3 rounded-2xl border border-[#2F3336] w-full max-h-[510px]" />}
          {tweet.audio && <AudioPlayer src={tweet.audio} caption={tweet.audioCaption} />}

          {tweet.quoteOf && typeof tweet.quoteOf === "object" && (
            <div className="mt-3 border border-[#2F3336] rounded-2xl p-3 hover:bg-[#080808]">
              <div className="text-sm text-[#71767B] mb-1">@{tweet.quoteOf.author?.username || "user"}</div>
              <div className="text-sm">{tweet.quoteOf.content}</div>
            </div>
          )}

          {error && <p className="text-xs text-[#F4212E] mt-2">{error}</p>}

          <div className="mt-3 flex items-center justify-between max-w-[480px] text-[#71767B]" onClick={(e) => e.stopPropagation()}>
            <ActionBtn icon={MessageCircle} label={formatCount(tweet.repliesCount)} onClick={() => setReplyOpen(true)} hover="hover:text-[#1D9BF0]" />
            <div className="relative">
              <ActionBtn icon={Repeat2} label={formatCount(tweet.repostsCount)} onClick={() => act(async () => { await api.post(`/api/tweets/${tweet._id}/repost`); })} hover="hover:text-[#00BA7C]" active={tweet.retweeted} activeColor="text-[#00BA7C]" />
            </div>
            <ActionBtn icon={Heart} label={formatCount(tweet.likesCount)} onClick={() => act(async () => { await api.post(`/api/tweets/${tweet._id}/like`); })} hover="hover:text-[#F91880]" active={tweet.liked} activeColor="text-[#F91880]" fillActive />
            <ActionBtn icon={BarChart2} label={formatCount(tweet.viewsCount)} onClick={() => {}} hover="hover:text-[#1D9BF0]" />
            <div className="flex items-center gap-1">
              <ActionBtn icon={Bookmark} label="" onClick={() => act(async () => { await api.post(`/api/tweets/${tweet._id}/bookmark`); })} hover="hover:text-[#1D9BF0]" />
              <button onClick={() => { navigator.clipboard?.writeText(`${window.location.origin}/tweet/${tweet._id}`); }} className="p-2 rounded-full hover:bg-[#1D9BF0]/10 hover:text-[#1D9BF0]" aria-label="Copy link"><Link2 className="h-[18px] w-[18px]" /></button>
            </div>
          </div>

          {compact && (
            <div className="mt-2 flex gap-2" onClick={(e) => e.stopPropagation()}>
              <button onClick={() => setQuoteOpen(true)} className="text-xs text-[#71767B] hover:text-[#1D9BF0]">{t("feed.quote")}</button>
            </div>
          )}
        </div>
      </div>

      <Modal open={replyOpen} onClose={() => setReplyOpen(false)} title={t("feed.reply")}>
        <p className="text-sm text-[#71767B] mb-3">Replying to <span className="text-[#1D9BF0]">@{author.username}</span></p>
        <textarea value={replyText} onChange={(e) => setReplyText(e.target.value)} rows={4} maxLength={280} className="w-full bg-transparent border border-[#2F3336] rounded-xl p-3 text-[#E7E9EA] outline-none focus:border-[#1D9BF0] resize-none" placeholder="Post your reply" />
        <div className="flex justify-between items-center mt-3">
          <span className="text-xs text-[#71767B]">{replyText.length}/280</span>
          <PrimaryButton disabled={!replyText.trim() || busy} onClick={() => act(async () => { await api.post(`/api/tweets/${tweet._id}/reply`, { content: replyText }); setReplyText(""); setReplyOpen(false); })}>{t("feed.reply")}</PrimaryButton>
        </div>
      </Modal>

      <Modal open={quoteOpen} onClose={() => setQuoteOpen(false)} title={t("feed.quote")}>
        <textarea value={quoteText} onChange={(e) => setQuoteText(e.target.value)} rows={4} maxLength={280} className="w-full bg-transparent border border-[#2F3336] rounded-xl p-3 text-[#E7E9EA] outline-none focus:border-[#1D9BF0] resize-none" placeholder="Add a comment" />
        <div className="border border-[#2F3336] rounded-xl p-3 mt-3 text-sm text-[#71767B]">@{author.username}: {tweet.content?.slice(0, 100)}</div>
        <div className="flex justify-between items-center mt-3">
          <span className="text-xs text-[#71767B]">{quoteText.length}/280</span>
          <PrimaryButton disabled={busy} onClick={() => act(async () => { await api.post(`/api/tweets/${tweet._id}/quote`, { content: quoteText }); setQuoteText(""); setQuoteOpen(false); })}>{t("feed.post")}</PrimaryButton>
        </div>
      </Modal>

      <Modal open={editOpen} onClose={() => setEditOpen(false)} title={t("feed.edit")}>
        <textarea value={editText} onChange={(e) => setEditText(e.target.value)} rows={4} maxLength={280} className="w-full bg-transparent border border-[#2F3336] rounded-xl p-3 text-[#E7E9EA] outline-none focus:border-[#1D9BF0] resize-none" />
        <div className="flex justify-end mt-3">
          <PrimaryButton disabled={!editText.trim() || busy} onClick={() => act(async () => { await api.patch(`/api/tweets/${tweet._id}`, { content: editText }); setEditOpen(false); })}>Save</PrimaryButton>
        </div>
      </Modal>
    </article>
  );
}

function ActionBtn({ icon: Icon, label, onClick, hover, active, activeColor, fillActive }: any) {
  return (
    <button onClick={onClick} className={`group flex items-center gap-1.5 text-[13px] ${active ? activeColor : ""} ${hover} transition-colors`}>
      <span className={`p-2 rounded-full group-hover:bg-current/10 ${active ? "" : ""}`}>
        <Icon className={`h-[18px] w-[18px] ${active && fillActive ? "fill-current" : ""}`} />
      </span>
      {label ? <span>{label}</span> : null}
    </button>
  );
}


