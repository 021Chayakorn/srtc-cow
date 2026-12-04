import type { Metadata, Viewport } from "next";
import { Noto_Sans_Thai } from "next/font/google";
import "./globals.css";
import { Credit } from "@/components/ui";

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
    <html lang="th" className={`${notoSansThai.variable} h-full`}>
      <body className="flex min-h-full flex-col antialiased">
        <div className="flex-1">{children}</div>
        <Credit />
      </body>
    </html>
  );
}
