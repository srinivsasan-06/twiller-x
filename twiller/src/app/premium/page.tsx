"use client";

import React from "react";
import { Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import AppShell from "@/components/layout/AppShell";
import { PrimaryButton, ErrorBanner, SuccessBanner, Spinner } from "@/components/ui/TwUI";
import api, { getApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

const ACCENTS: Record<string, string> = { free: "#71767B", bronze: "#CD7F32", silver: "#C0C0C0", gold: "#FFD700" };

export default function PremiumPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const { usage, refreshUsage } = useAuth();
  const [plans, setPlans] = React.useState<any[]>([]);
  const [windowInfo, setWindowInfo] = React.useState<any>(null);
  const [gateway, setGateway] = React.useState("");
  const [error, setError] = React.useState("");
  const [success, setSuccess] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    api.get("/api/subscriptions/plans").then((r) => { setPlans(r.data.items || []); setWindowInfo(r.data.paymentWindow); setGateway(r.data.gatewayMode); }).catch((e) => setError(getApiError(e)));
  }, []);

  const pay = async (planKey: string) => {
    setBusy(true); setError(""); setSuccess("");
    try {
      const order = await api.post("/api/subscriptions/create-order", { planKey });
      const { orderId, amount, currency, keyId, plan } = order.data;

      // Real Razorpay checkout when configured; mock confirmation in dev/test.
      if (order.data.gatewayMode === "razorpay" && typeof window !== "undefined" && (window as any).Razorpay) {
        const rzp = new (window as any).Razorpay({
          key: keyId, amount, currency, order_id: orderId, name: "Twiller X",
          description: `${plan.name} subscription`, prefill: { email: "" },
          handler: async (resp: any) => {
            try {
              const r = await api.post("/api/subscriptions/verify", resp);
              setSuccess(`Subscribed to ${r.data.plan}. Invoice generated & emailed.`);
              await refreshUsage();
            } catch (e) { setError(getApiError(e)); }
          },
        });
        rzp.open();
        return;
      }
      if (gateway === "unconfigured") throw new Error(t("plans.gatewayUnavailable"));

      // Local demo: server returns an HMAC-signed mock confirmation (dev-only, no real money)
      const confirm = window.confirm(`Test gateway — confirm a mock ₹${amount / 100} payment for ${plan.name}? (development only, no real money)`);
      if (!confirm) return;
      const mock = await api.post("/api/dev/mock-payment", { orderId });
      const verify = await api.post("/api/subscriptions/verify", mock.data);
      setSuccess(`Subscribed to ${verify.data.plan}. Invoice generated & emailed.`);
      await refreshUsage();
    } catch (e: any) {
      setError(getApiError(e));
    } finally { setBusy(false); }
  };

  return (
    <AppShell header={<div className="h-[53px] flex items-center px-4"><h1 className="text-xl font-bold">{t("right.subscribePremium")}</h1></div>}>
      <div className="p-4">
        <ErrorBanner message={error} />
        <SuccessBanner message={success} />
        {usage && (
          <div className="mb-4 text-sm text-[#71767B]">
            {t("right.currentPlan")}: <b className="text-[#E7E9EA]">{usage.planName}</b> · {t("right.remainingAllowance")}: <b className="text-[#E7E9EA]">{usage.unlimited ? "∞" : usage.remaining}</b>
          </div>
        )}
        {windowInfo && (
          <div className={`mb-4 rounded-xl px-4 py-3 text-sm border ${windowInfo.allowed ? "border-[#00BA7C]/50 text-[#00BA7C]" : "border-[#F4212E]/50 text-[#F4212E]"}`}>
            {windowInfo.allowed ? `Payments open now (${windowInfo.start}–${windowInfo.end})` : windowInfo.message}
          </div>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          {plans.map((p) => (
            <div key={p.key} className="rounded-2xl border border-[#2F3336] p-4 flex flex-col">
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-full" style={{ background: ACCENTS[p.key] }} />
                <h3 className="font-bold text-lg">{t(`plans.${p.key}`)}</h3>
                {usage?.planKey === p.key && <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#1D9BF0] text-white font-bold">CURRENT</span>}
              </div>
              <div className="text-2xl font-bold mt-2">₹{p.priceInr}<span className="text-sm font-normal text-[#71767B]">/{t("plans.tweetsPerDay")}</span></div>
              <div className="text-sm text-[#71767B] mb-3">{p.tweetLimit >= 1000000 ? t("plans.unlimited") : `${p.tweetLimit} tweets/day`}</div>
              <ul className="space-y-1.5 text-sm flex-1">
                {(p.features || []).map((f: string) => (
                  <li key={f} className="flex items-start gap-2"><Check className="h-4 w-4 text-[#00BA7C] mt-0.5 shrink-0" />{f}</li>
                ))}
              </ul>
              <div className="mt-4">
                {p.key === "free" ? (
                  <button disabled={busy} onClick={() => api.post("/api/subscriptions/downgrade", { planKey: "free" }).then(() => refreshUsage())}
                    className="w-full rounded-full border border-[#2F3336] py-2 font-bold text-sm hover:bg-[#181818] disabled:opacity-50">
                    {t("plans.downgrade")}
                  </button>
                ) : (
                  <PrimaryButton disabled={busy || !windowInfo?.allowed} onClick={() => pay(p.key)} className="w-full">
                    {busy ? <Spinner size={16} /> : t("plans.upgrade")}
                  </PrimaryButton>
                )}
              </div>
            </div>
          ))}
        </div>
        <div className="mt-5 flex gap-3 text-sm">
          <button onClick={() => router.push("/subscription")} className="tw-link">{t("plans.currentSubscription")}</button>
          <button onClick={() => router.push("/payment/history")} className="tw-link">{t("plans.paymentHistory")}</button>
        </div>
        <p className="text-[11px] text-[#71767B] mt-4">Gateway mode: {gateway || "…"}. Production requires RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET.</p>
      </div>
    </AppShell>
  );
}
