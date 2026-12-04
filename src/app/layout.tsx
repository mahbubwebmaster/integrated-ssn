import type { Metadata } from "next";
import { Suspense } from "react";
import { Tiro_Bangla, Geist_Mono } from "next/font/google";
import "./globals.css";
import { AppShell } from "@/components/AppShell";
import { Providers } from "@/components/Providers";

const tiroBangla = Tiro_Bangla({
  weight: "400",
  style: ["normal", "italic"],
  subsets: ["bengali", "latin"],
  variable: "--font-tiro-bangla",
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "সমন্বিত সুবিধাভোগী ব্যবস্থাপনা | জেলা প্রশাসন, নেত্রকোণা",
  description:
    "সমন্বিত সুবিধাভোগী ব্যবস্থাপনা ও সামাজিক নিরাপত্তা কর্মসূচি অডিট পোর্টাল • জেলা প্রশাসন, নেত্রকোণা",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="bn"
      className={`${tiroBangla.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-slate-50 text-slate-900 font-sans overflow-x-hidden max-w-[100vw]">
        <Providers>
          <Suspense fallback={<div className="min-h-screen bg-slate-50" />}>
            <AppShell>{children}</AppShell>
          </Suspense>
        </Providers>
      </body>
    </html>
  );
}
