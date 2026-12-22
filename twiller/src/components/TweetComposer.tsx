"use client";

import React from "react";
import { useTranslation } from "react-i18next";
import { Image as ImageIcon, Mic, Smile, Globe, Users, Lock, BarChart3, X, Send } from "lucide-react";
import api, { getApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Avatar, PrimaryButton, ErrorBanner, Spinner } from "./ui/TwUI";
import AudioRecorderModal from "./AudioRecorderModal";

const EMOJIS = ["😀", "😂", "❤️", "🔥", "🎉", "👏", "💡", "🚀", "📈", "🧪", "🏏", "✨"];

export default function TweetComposer({ autoFocus, onDone, replyTo, quoteOf, placeholder }: {
  autoFocus?: boolean;
  onDone?: (tweet?: any) => void;
  replyTo?: string;
  quoteOf?: string;
  placeholder?: string;
}) {
  const { t } = useTranslation();
  const { user, usage, refreshUsage } = useAuth();
  const [content, setContent] = React.useState("");
  const [image, setImage] = React.useState("");
  const [audio, setAudio] = React.useState<{ url: string; duration: number; caption: string } | null>(null);
  const [pollOpen, setPollOpen] = React.useState(false);
  const [pollOptions, setPollOptions] = React.useState(["", ""]);
  const [visibility, setVisibility] = React.useState("public");
  const [showEmojis, setShowEmojis] = React.useState(false);
  const [audioModal, setAudioModal] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const [uploading, setUploading] = React.useState(false);
  const textRef = React.useRef<HTMLTextAreaElement>(null);

  React.useEffect(() => { if (autoFocus) textRef.current?.focus(); }, [autoFocus]);

  const onImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setError(""); setUploading(true);
    try {
      const form = new FormData();
      form.append("file", f);
      const r = await api.post("/api/uploads/media", form, { headers: { "Content-Type": "multipart/form-data" } });
      setImage(r.data.url);
    } catch (err) { setError(getApiError(err)); } finally { setUploading(false); }
  };

  const submit = async () => {
    if (!content.trim() && !image && !audio) return;
    setBusy(true); setError("");
    try {
      const payload: any = { content, image: image || undefined, audio: audio?.url, audioDuration: audio?.duration, audioCaption: audio?.caption, visibility, replyTo, quoteOf };
      if (pollOpen) {
        const options = pollOptions.map((o) => o.trim()).filter(Boolean);
        if (options.length >= 2) payload.poll = { options };
      }
      const r = await api.post("/api/tweets", payload);
      setContent(""); setImage(""); setAudio(null); setPollOpen(false); setPollOptions(["", ""]);
      await refreshUsage();
      onDone?.(r.data.tweet);
      window.dispatchEvent(new Event("twiller:tweet-created"));
    } catch (err) {
      setError(getApiError(err));
      try { await refreshUsage(); } catch {}
    } finally { setBusy(false); }
  };

  const remaining = 280 - content.length;
  const limitReached = Boolean(usage && !usage.unlimited && (usage.remaining ?? 0) <= 0);

  return (
    <div className="flex gap-3">
      <Avatar src={user?.avatar} name={user?.displayName} size={40} />
      <div className="flex-1 min-w-0">
        <textarea
          ref={textRef}
          value={content}
          onChange={(e) => setContent(e.target.value.slice(0, 280))}
          rows={3}
          placeholder={placeholder || t("feed.whatsHappening")}
          className="w-full bg-transparent text-[20px] leading-7 placeholder-[#71767B] outline-none resize-none"
        />

        {image && (
          <div className="relative mb-3">
            <img src={image} alt="" className="rounded-2xl border border-[#2F3336] max-h-[360px] w-full object-cover" />
            <button onClick={() => setImage("")} className="absolute top-2 right-2 rounded-full bg-black/80 p-1.5"><X className="h-4 w-4" /></button>
          </div>
        )}
        {audio && (
          <div className="mb-3 rounded-xl border border-[#2F3336] p-2 flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold">🎵 {audio.caption || "Audio post"}</div>
              <audio src={`${api.defaults.baseURL}${audio.url}`} controls className="w-full mt-1" />
            </div>
            <button onClick={() => setAudio(null)} className="p-1.5 text-[#71767B] hover:text-[#E7E9EA]"><X className="h-4 w-4" /></button>
          </div>
        )}
        {pollOpen && (
          <div className="mb-3 rounded-xl border border-[#2F3336] p-3 space-y-2">
            {pollOptions.map((o, i) => (
              <input key={i} value={o} onChange={(e) => setPollOptions((prev) => prev.map((v, idx) => idx === i ? e.target.value : v))} placeholder={`Choice ${i + 1}`} className="w-full bg-[#16181C] border border-[#2F3336] rounded-lg px-3 py-2 text-sm outline-none focus:border-[#1D9BF0]" />
            ))}
            {pollOptions.length < 4 && <button onClick={() => setPollOptions((p) => [...p, ""])} className="text-xs tw-link">+ Add choice</button>}
          </div>
        )}

        {showEmojis && (
          <div className="flex flex-wrap gap-1 mb-2 p-2 rounded-xl border border-[#2F3336]">
            {EMOJIS.map((em) => <button key={em} onClick={() => { setContent((c) => (c + em).slice(0, 280)); setShowEmojis(false); }} className="text-xl p-1 hover:bg-[#181818] rounded">{em}</button>)}
          </div>
        )}

        <ErrorBanner message={error} />
        {limitReached && <p className="text-xs text-[#F4212E] mb-2">{t("feed.limitReached")}</p>}

        <div className="flex items-center justify-between border-t border-[#2F3336] pt-3 mt-2">
          <div className="flex items-center gap-0.5 text-[#1D9BF0]">
            <label className="p-2 rounded-full hover:bg-[#1D9BF0]/10 cursor-pointer" title="Add image">
              <ImageIcon className="h-5 w-5" />
              <input type="file" accept="image/*" onChange={onImage} className="hidden" />
            </label>
            <button type="button" onClick={() => setAudioModal(true)} className="p-2 rounded-full hover:bg-[#1D9BF0]/10" title={t("audio.recordAudio")}><Mic className="h-5 w-5" /></button>
            <button type="button" onClick={() => setShowEmojis((v) => !v)} className="p-2 rounded-full hover:bg-[#1D9BF0]/10" title="Emoji"><Smile className="h-5 w-5" /></button>
            <button type="button" onClick={() => setPollOpen((v) => !v)} className="p-2 rounded-full hover:bg-[#1D9BF0]/10" title="Poll"><BarChart3 className="h-5 w-5" /></button>
            <select
              value={visibility}
              onChange={(e) => setVisibility(e.target.value)}
              title="Post visibility"
              className="bg-transparent text-[#1D9BF0] text-xs font-bold outline-none cursor-pointer ml-1"
            >
              <option value="public" className="bg-black">🌐 Public</option>
              <option value="followers" className="bg-black">👥 Followers</option>
              <option value="private" className="bg-black">🔒 Only me</option>
            </select>
            {uploading && <Spinner size={16} />}
          </div>

          <div className="flex items-center gap-3">
            {content.length > 0 && (
              <span className={`text-xs ${remaining < 0 ? "text-[#F4212E]" : remaining < 20 ? "text-[#FFD400]" : "text-[#71767B]"}`}>{remaining}</span>
            )}
            {usage && <span className="hidden sm:inline text-[11px] text-[#71767B]">{usage.unlimited ? "∞" : `${usage.remaining} left`}</span>}
            <PrimaryButton disabled={busy || uploading || limitReached || (!content.trim() && !image && !audio)} onClick={submit}>
              {busy ? <Spinner size={16} /> : replyTo ? t("feed.reply") : t("feed.post")}
            </PrimaryButton>
          </div>
        </div>
      </div>

      <AudioRecorderModal open={audioModal} onClose={() => setAudioModal(false)} onAttached={(a) => setAudio(a)} />
    </div>
  );
}
