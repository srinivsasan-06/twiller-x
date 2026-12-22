"use client";

import SimplePage from "@/components/SimplePage";
import { useTranslation } from "react-i18next";

export default function FollowPage() {
  const { t } = useTranslation();
  return <SimplePage title={t("nav.follow")}>{t("common.comingSoon")}</SimplePage>;
}
