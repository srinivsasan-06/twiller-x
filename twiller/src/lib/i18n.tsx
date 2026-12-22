"use client";

import React, { useEffect } from "react";
import i18n from "i18next";
import { initReactI18next, I18nextProvider } from "react-i18next";
import en from "../locales/en.json";
import es from "../locales/es.json";
import hi from "../locales/hi.json";
import pt from "../locales/pt.json";
import zh from "../locales/zh.json";
import fr from "../locales/fr.json";

export const LANGUAGES = [
  { code: "en", name: "English", native: "English", channel: "sms" },
  { code: "es", name: "Spanish", native: "Español", channel: "sms" },
  { code: "hi", name: "Hindi", native: "हिन्दी", channel: "sms" },
  { code: "pt", name: "Portuguese", native: "Português", channel: "sms" },
  { code: "zh", name: "Chinese (Simplified)", native: "简体中文", channel: "sms" },
  { code: "fr", name: "French", native: "Français", channel: "email" },
];

if (!i18n.isInitialized) {
  i18n.use(initReactI18next).init({
    resources: {
      en: { translation: en },
      es: { translation: es },
      hi: { translation: hi },
      pt: { translation: pt },
      zh: { translation: zh },
      fr: { translation: fr },
    },
    lng: "en",
    fallbackLng: "en",
    interpolation: { escapeValue: false },
  });
}

export function setAppLanguage(code: string) {
  if (LANGUAGES.some((l) => l.code === code)) {
    i18n.changeLanguage(code);
    if (typeof window !== "undefined") localStorage.setItem("twiller_lang", code);
    document.documentElement.lang = code;
  }
}

export function I18nProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const saved = typeof window !== "undefined" ? localStorage.getItem("twiller_lang") : null;
    if (saved) setAppLanguage(saved);
  }, []);
  return <I18nextProvider i18n={i18n}>{children}</I18nextProvider>;
}

export default i18n;
