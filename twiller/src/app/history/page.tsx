"use client";

import SimplePage from "@/components/SimplePage";
import { useTranslation } from "react-i18next";

export default function HistoryPage() {
  const { t } = useTranslation();
  return <SimplePage title={t("nav.history")}>{t("common.comingSoon")}</SimplePage>;
}
