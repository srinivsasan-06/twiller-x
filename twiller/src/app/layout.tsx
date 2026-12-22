import type { Metadata } from "next";
import "./globals.css";
import { I18nProvider } from "@/lib/i18n";
import { AuthProvider } from "@/context/AuthContext";
import { NotificationListener } from "@/components/NotificationListener";

export const metadata: Metadata = {
  title: "Twiller X",
  description: "Twiller X — real-time social media inspired by X",
  icons: { icon: "/favicon.ico" },
  manifest: "/manifest.json",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="antialiased bg-black text-[#E7E9EA]">
        <I18nProvider>
          <AuthProvider>
            <NotificationListener />
            {children}
          </AuthProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
