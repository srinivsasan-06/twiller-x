"use client";

import React from "react";
import { useTranslation } from "react-i18next";
import { Mic, Square, Upload, Pause, Play } from "lucide-react";
import api, { getApiError } from "@/lib/api";
import { Modal, PrimaryButton, ErrorBanner, Spinner } from "./ui/TwUI";
import { OtpDialog } from "./OtpDialog";

export default function AudioRecorderModal({ open, onClose, onAttached }: {
  open: boolean;
  onClose: () => void;
  onAttached: (audio: { url: string; duration: number; caption: string }) => void;
}) {
  const { t } = useTranslation();
  const [availability, setAvailability] = React.useState<any>(null);
  const [recording, setRecording] = React.useState(false);
  const [paused, setPaused] = React.useState(false);
  const [seconds, setSeconds] = React.useState(0);
  const [blob, setBlob] = React.useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = React.useState<string>("");
  const [caption, setCaption] = React.useState("");
  const [authorization, setAuthorization] = React.useState<string>("");
  const [otpOpen, setOtpOpen] = React.useState(false);
  const [otpDestination, setOtpDestination] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const recorderRef = React.useRef<MediaRecorder | null>(null);
  const chunksRef = React.useRef<Blob[]>([]);
  const timerRef = React.useRef<any>(null);

  React.useEffect(() => {
    if (!open) return;
    api.get("/api/audio/availability").then((r) => setAvailability(r.data)).catch(() => {});
  }, [open]);

  React.useEffect(() => {
    if (!recording) return;
    timerRef.current = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timerRef.current);
  }, [recording]);

  React.useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);

  const startRecord = async () => {
    setError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : "";
      const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      chunksRef.current = [];
      rec.ondataavailable = (e) => { if (e.data.size) chunksRef.current.push(e.data); };
      rec.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const b = new Blob(chunksRef.current, { type: rec.mimeType || "audio/webm" });
        setBlob(b);
        setPreviewUrl(URL.createObjectURL(b));
      };
      recorderRef.current = rec;
      setSeconds(0);
      rec.start();
      setRecording(true);
      setPaused(false);
    } catch {
      setError(t("audio.microphonePermission"));
    }
  };

  const stopRecord = () => {
    recorderRef.current?.stop();
    setRecording(false);
    setPaused(false);
  };

  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setError("");
    if (f.size > (availability?.maxSizeBytes || 100 * 1024 * 1024)) return setError(t("audio.sizeLimit"));
    setBlob(f);
    setPreviewUrl(URL.createObjectURL(f));
  };

  const requestOtp = async () => {
    setBusy(true); setError("");
    try {
      const r = await api.post("/api/audio/send-otp");
      setOtpDestination(r.data.destination);
      setOtpOpen(true);
    } catch (e) { setError(getApiError(e)); } finally { setBusy(false); }
  };

  const publish = async () => {
    if (!blob) return;
    setBusy(true); setError("");
    try {
      let authToken = authorization;
      if (!authToken) {
        const otpRes = await api.post("/api/audio/send-otp");
        setOtpDestination(otpRes.data.destination);
        setOtpOpen(true);
        setBusy(false);
        return;
      }
      const ext = blob.type.includes("wav") ? "wav" : blob.type.includes("mp3") ? "mp3" : blob.type.includes("ogg") ? "ogg" : "webm";
      const form = new FormData();
      form.append("file", blob, `audio.${ext}`);
      form.append("authorization", authToken);
      form.append("caption", caption);
      const r = await api.post("/api/audio/upload", form, { headers: { "Content-Type": "multipart/form-data" } });
      onAttached({ url: r.data.url, duration: r.data.duration, caption });
      setBlob(null); setCaption(""); setAuthorization("");
      onClose();
    } catch (e) { setError(getApiError(e)); } finally { setBusy(false); }
  };

  return (
    <>
      <Modal open={open} onClose={onClose} title={t("audio.recordAudio")} wide>
        {availability && !availability.allowed && <ErrorBanner message={t("audio.audioWindow")} />}
        <ErrorBanner message={error} />

        <div className="flex flex-wrap gap-2 mb-4">
          {!recording ? (
            <PrimaryButton onClick={startRecord} disabled={Boolean(availability && !availability.allowed)}>
              <span className="flex items-center gap-2"><Mic className="h-4 w-4" />{t("audio.startRecording")}</span>
            </PrimaryButton>
          ) : (
            <>
              <button onClick={() => { if (recorderRef.current?.state === "recording") { recorderRef.current.pause(); setPaused(true); } else { recorderRef.current?.resume(); setPaused(false); } }} className="rounded-full border border-[#2F3336] px-4 py-2 flex items-center gap-2">
                {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}{paused ? t("audio.resume") : t("audio.pause")}
              </button>
              <button onClick={stopRecord} className="rounded-full bg-[#F4212E] text-white px-4 py-2 flex items-center gap-2 font-bold">
                <Square className="h-4 w-4" />{t("audio.stop")}
              </button>
            </>
          )}
          <label className="rounded-full border border-[#2F3336] px-4 py-2 flex items-center gap-2 cursor-pointer hover:bg-[#181818]">
            <Upload className="h-4 w-4" />{t("audio.uploadExisting")}
            <input type="file" accept="audio/*,.mp3,.wav,.m4a,.ogg,.webm" onChange={onFile} className="hidden" />
          </label>
        </div>

        {recording && (
          <div className="text-[#F4212E] font-semibold mb-3 flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-[#F4212E] animate-pulse" />
            {t("audio.recording")} {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")} / 5:00
          </div>
        )}

        {previewUrl && (
          <div className="mb-4">
            <audio src={previewUrl} controls className="w-full" />
            <input value={caption} onChange={(e) => setCaption(e.target.value)} placeholder={t("audio.caption")} className="mt-3 w-full bg-[#16181C] border border-[#2F3336] rounded-lg px-3 py-2 text-sm outline-none focus:border-[#1D9BF0]" />
          </div>
        )}

        <div className="flex justify-end gap-2">
          <button onClick={onClose} className="rounded-full border border-[#2F3336] px-4 py-2">{t("common.cancel")}</button>
          <PrimaryButton disabled={!blob || busy || Boolean(availability && !availability.allowed)} onClick={publish}>
            {busy ? <Spinner size={16} /> : t("audio.publish")}
          </PrimaryButton>
        </div>
      </Modal>

      <OtpDialog
        open={otpOpen}
        onClose={() => setOtpOpen(false)}
        title={t("audio.verifyOtp")}
        destination={otpDestination}
        loading={busy}
        error={error}
        onSubmit={async (code) => {
          setBusy(true); setError("");
          try {
            const r = await api.post("/api/audio/verify-otp", { code });
            setAuthorization(r.data.authorization);
            setOtpOpen(false);
            await publishWithToken(r.data.authorization);
          } catch (e) { setError(getApiError(e)); } finally { setBusy(false); }
        }}
      />
    </>
  );

  async function publishWithToken(token: string) {
    if (!blob) return;
    setBusy(true); setError("");
    try {
      const ext = blob.type.includes("wav") ? "wav" : blob.type.includes("mp3") ? "mp3" : blob.type.includes("ogg") ? "ogg" : "webm";
      const form = new FormData();
      form.append("file", blob, `audio.${ext}`);
      form.append("authorization", token);
      form.append("caption", caption);
      const r = await api.post("/api/audio/upload", form, { headers: { "Content-Type": "multipart/form-data" } });
      onAttached({ url: r.data.url, duration: r.data.duration, caption });
      setBlob(null); setCaption(""); setAuthorization("");
      onClose();
    } catch (e) { setError(getApiError(e)); } finally { setBusy(false); }
  }
}
