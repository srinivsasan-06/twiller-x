"use client";

import SimplePage from "@/components/SimplePage";
import { useTranslation } from "react-i18next";

export default function CommunitiesPage() {
  const { t } = useTranslation();
  return <SimplePage title={t("nav.communities")}>{t("common.comingSoon")}</SimplePage>;
}
