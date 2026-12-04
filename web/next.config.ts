import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // ปิดไว้: แอปนี้เป็นหน้าแบบ dynamic ที่อ่านฐานข้อมูลเกือบทุกหน้า
  cacheComponents: false,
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
