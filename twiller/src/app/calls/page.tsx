"use client";

import SimplePage from "@/components/SimplePage";
import { useTranslation } from "react-i18next";

export default function CallsPage() {
  const { t } = useTranslation();
  return <SimplePage title={t("nav.calls")}>{t("common.comingSoon")}</SimplePage>;
}
