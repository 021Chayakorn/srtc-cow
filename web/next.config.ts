import type { NextConfig } from "next";
import { readFileSync } from "node:fs";

// เลขเวอร์ชันมาจาก package.json ที่เดียว แล้วส่งเข้าแอปตอน build เพื่อแสดงท้ายหน้า
const { version } = JSON.parse(readFileSync(`${process.cwd()}/package.json`, "utf8")) as { version: string };

const nextConfig: NextConfig = {
  output: "standalone",
  env: { NEXT_PUBLIC_APP_VERSION: version },
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" }, // ให้พิมพ์ใบเสร็จผ่าน iframe ในหน้าเดียวกันได้
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
  // ปิดไว้: แอปนี้เป็นหน้าแบบ dynamic ที่อ่านฐานข้อมูลเกือบทุกหน้า
  cacheComponents: false,
  // รูปสลิปจากมือถือมักใหญ่ 2–6 MB (ค่าเริ่มต้นของ Next คือ 1 MB ทำให้ส่งสลิปไม่ผ่าน)
  experimental: { serverActions: { bodySizeLimit: "10mb" } },
  // ตรวจ type แยกต่างหากด้วย `npx tsc --noEmit`
  // (ปิดในขั้น build เพื่อให้ build ใน container ไม่ค้าง)
  typescript: { ignoreBuildErrors: true },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
