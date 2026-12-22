"use client";

import React from "react";
import { Download } from "lucide-react";
import { useTranslation } from "react-i18next";
import AppShell from "@/components/layout/AppShell";
import { Spinner, ErrorBanner } from "@/components/ui/TwUI";
import api, { getApiError } from "@/lib/api";

export default function PaymentHistoryPage() {
  const { t } = useTranslation();
  const [data, setData] = React.useState<any>(null);
  const [error, setError] = React.useState("");

  React.useEffect(() => {
    api.get("/api/subscriptions/history").then((r) => setData(r.data)).catch((e) => setError(getApiError(e)));
  }, []);

  const download = async (id: string) => {
    try {
      const r = await api.get(`/api/invoices/${id}`, { responseType: "blob" });
      const url = URL.createObjectURL(r.data);
      const a = document.createElement("a");
      a.href = url; a.download = `invoice-${id}.pdf`; a.click();
      URL.revokeObjectURL(url);
    } catch (e) { setError(getApiError(e)); }
  };

  const invoiceFor = (paymentId: string) => data?.invoices?.find((i: any) => i.payment === paymentId || i.payment?._id === paymentId);

  return (
    <AppShell header={<div className="h-[53px] flex items-center px-4"><h1 className="text-xl font-bold">{t("plans.paymentHistory")}</h1></div>}>
      <div className="p-4">
        <ErrorBanner message={error} />
        {!data ? <div className="py-16 flex justify-center"><Spinner size={32} /></div> :
          data.items.length === 0 ? <div className="py-16 text-center text-[#71767B]">{t("plans.noPayments")}</div> : (
            <div className="space-y-2">
              {data.items.map((p: any) => {
                const inv = invoiceFor(p._id);
                return (
                  <div key={p._id} className="rounded-xl border border-[#2F3336] p-4 flex items-center justify-between gap-3">
                    <div>
                      <div className="font-bold">{t(`plans.${p.planKey}`)} · ₹{(p.amount / 100).toFixed(2)}</div>
                      <div className="text-xs text-[#71767B]">{p.razorpayPaymentId || p.razorpayOrderId} · {p.status} · {new Date(p.createdAt).toLocaleString()}</div>
                    </div>
                    {inv && (
                      <button onClick={() => download(inv._id)} className="flex items-center gap-1.5 rounded-full border border-[#2F3336] px-4 py-1.5 text-sm font-bold hover:bg-[#181818]">
                        <Download className="h-4 w-4" />{t("plans.downloadInvoice")}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
      </div>
    </AppShell>
  );
}
