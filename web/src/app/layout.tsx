import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { Noto_Sans_Thai } from "next/font/google";
import "./globals.css";
import { Suspense } from "react";
import { Credit } from "@/components/ui";
import { TestModeBanner } from "@/components/test-mode-banner";
import { Presence } from "@/components/presence";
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

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // ดูจากคุกกี้ว่าเป็นใคร (ไม่ต้องแตะฐานข้อมูล) เพื่อให้หน้า dev แยกนับได้
  const jar = await cookies();
  const role = jar.has("srtc_staff") ? "staff" : jar.has("srtc_app") ? "applicant" : "guest";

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
        <Presence role={role} />
        <TestModeBanner />
        <div className="flex-1">{children}</div>
        <Credit />
      </body>
    </html>
  );
}
