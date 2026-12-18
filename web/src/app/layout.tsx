import type { Metadata, Viewport } from "next";
import { Noto_Sans_Thai } from "next/font/google";
import "./globals.css";
import { Suspense } from "react";
import { Credit } from "@/components/ui";
import { TestModeBanner } from "@/components/test-mode-banner";
import { Flash } from "@/components/flash";
import { THEME_INIT, ThemeSync } from "@/components/theme-toggle";

const notoSansThai = Noto_Sans_Thai({
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-noto-thai",
});

export const metadata: Metadata = {
  title: "ระบบสั่งจองเครื่องแบบและอุปกรณ์ | วิทยาลัยเทคนิคสุราษฎร์ธานี",
  description: "กิจกรรมส่งเสริมสหการ วิทยาลัยเทคนิคสุราษฎร์ธานี · DEVELOP BY UKC_TEAM",
  applicationName: "SRTC Co-op Order",
  authors: [{ name: "UKC_TEAM" }],
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#1e3a8a",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="th" className={`${notoSansThai.variable} h-full`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT }} />
      </head>
      <body className="flex min-h-full flex-col antialiased">
        <ThemeSync />
        <Suspense>
          <Flash />
        </Suspense>
        <TestModeBanner />
        <div className="flex-1">{children}</div>
        <Credit />
      </body>
    </html>
  );
}
