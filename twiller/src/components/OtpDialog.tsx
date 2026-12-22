"use client";

import React from "react";
import { Modal, PrimaryButton, ErrorBanner, Spinner } from "./ui/TwUI";
import { useTranslation } from "react-i18next";

export function OtpDialog({ open, onClose, title, destination, onSubmit, loading, error }: {
  open: boolean;
  onClose: () => void;
  title: string;
  destination?: string;
  onSubmit: (code: string) => Promise<void>;
  loading?: boolean;
  error?: string | null;
}) {
  const { t } = useTranslation();
  const [code, setCode] = React.useState("");
  React.useEffect(() => { if (open) setCode(""); }, [open]);
  return (
    <Modal open={open} onClose={onClose} title={title}>
      {destination && (
        <p className="text-[#71767B] text-sm mb-4">
          Code sent to <span className="text-[#E7E9EA]">{destination}</span>
        </p>
      )}
      <ErrorBanner message={error} />
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (code.trim().length < 4) return;
          await onSubmit(code.trim());
        }}
        className="space-y-4"
      >
        <input
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
          placeholder={t("auth.otpCode")}
          inputMode="numeric"
          autoFocus
          className="w-full bg-[#16181C] border border-[#2F3336] rounded-lg px-4 py-3 text-[#E7E9EA] text-2xl tracking-[0.4em] text-center focus:border-[#1D9BF0] outline-none"
        />
        <PrimaryButton type="submit" disabled={loading || code.length < 6} className="w-full">
          {loading ? <Spinner size={18} /> : t("auth.confirm")}
        </PrimaryButton>
      </form>
    </Modal>
  );
}
