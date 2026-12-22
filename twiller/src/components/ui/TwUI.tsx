"use client";

import React from "react";
import { BadgeCheck } from "lucide-react";

export function TwillerLogo({ size = 30 }: { size?: number }) {
  return (
    <div className="flex items-center gap-2 select-none">
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"
          fill="#E7E9EA"
        />
      </svg>
      <span className="font-bold text-xl tracking-tight text-[#E7E9EA]">Twiller X</span>
    </div>
  );
}

export function Avatar({ src, name, size = 40 }: { src?: string; name?: string; size?: number }) {
  const [failed, setFailed] = React.useState(false);
  const initial = (name || "U").charAt(0).toUpperCase();
  return (
    <div
      className="rounded-full overflow-hidden bg-[#16181C] border border-[#2F3336] flex items-center justify-center shrink-0 text-[#E7E9EA] font-bold"
      style={{ width: size, height: size, fontSize: Math.max(12, size * 0.4) }}
    >
      {src && !failed ? (
        <img src={src} alt={name || "Avatar"} className="w-full h-full object-cover" onError={() => setFailed(true)} />
      ) : (
        initial
      )}
    </div>
  );
}

export function VerifiedBadge() {
  return <BadgeCheck className="h-[18px] w-[18px] text-[#1D9BF0] fill-[#1D9BF0] stroke-[#000000] shrink-0" />;
}

export function Spinner({ size = 24 }: { size?: number }) {
  return (
    <div
      className="animate-spin rounded-full border-2 border-[#2F3336] border-t-[#1D9BF0]"
      style={{ width: size, height: size }}
      role="status"
    />
  );
}

export function Modal({ open, onClose, title, children, wide = false }: {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3" onClick={onClose}>
      <div
        className={`w-full ${wide ? "max-w-xl" : "max-w-md"} bg-black border border-[#2F3336] rounded-2xl max-h-[92vh] overflow-y-auto tw-scroll`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#2F3336] sticky top-0 bg-black z-10">
          <h2 className="text-xl font-bold">{title}</h2>
          <button onClick={onClose} className="h-9 w-9 rounded-full hover:bg-[#181818] text-[#E7E9EA] text-xl leading-none" aria-label="Close">
            ×
          </button>
        </div>
        <div className="p-4">{children}</div>
      </div>
    </div>
  );
}

export function PrimaryButton({ children, disabled, onClick, type = "button", className = "", ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`rounded-full bg-[#EFF3F4] text-[#0F1419] font-bold px-5 py-2.5 text-[15px] hover:bg-[#D7DBDC] disabled:opacity-50 disabled:cursor-not-allowed transition-colors ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

export function OutlineButton({ children, disabled, onClick, type = "button", className = "", ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`rounded-full border border-[#2F3336] text-[#E7E9EA] font-bold px-5 py-2 text-[15px] hover:bg-[#181818] disabled:opacity-50 transition-colors ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

export function ErrorBanner({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <div className="rounded-xl border border-[#F4212E]/60 bg-[#F4212E]/10 text-[#F4212E] px-4 py-3 text-sm mb-3">
      {message}
    </div>
  );
}

export function SuccessBanner({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <div className="rounded-xl border border-[#00BA7C]/60 bg-[#00BA7C]/10 text-[#00BA7C] px-4 py-3 text-sm mb-3">
      {message}
    </div>
  );
}

export function formatCount(n?: number): string {
  if (!n) return "";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, "")}K`;
  return String(n);
}

export function formatTime(date?: string): string {
  if (!date) return "";
  const d = new Date(date);
  const diff = Date.now() - d.getTime();
  if (diff < 60_000) return `${Math.max(1, Math.floor(diff / 1000))}s`;
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h`;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
