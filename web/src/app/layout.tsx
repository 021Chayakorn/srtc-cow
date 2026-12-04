import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Credit } from "@/components/ui";

export const metadata: Metadata = {
  title: "ระบบสั่งจองเครื่องแบบและอุปกรณ์ | วิทยาลัยเทคนิคสุราษฎร์ธานี",
  description: "กิจกรรมส่งเสริมสหการ วิทยาลัยเทคนิคสุราษฎร์ธานี · DEVELOP BY UKC_TEAM",
  applicationName: "SRTC Co-op Order",
  authors: [{ name: "UKC_TEAM" }],
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="th" className="h-full">
      <body className="flex min-h-full flex-col">
        <div className="flex-1">{children}</div>
        <Credit />
      </body>
    </html>
  );
}
