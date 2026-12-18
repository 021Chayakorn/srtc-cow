"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

/**
 * อัปเดตข้อมูลในหน้าเองทุก ๆ กี่วินาที (real time แบบเบา ๆ)
 * - หยุดเมื่อสลับแท็บไปทำอย่างอื่น แล้วรีเฟรชทันทีเมื่อกลับมา
 * - ใช้ router.refresh() จึงอัปเดตเฉพาะข้อมูล ไม่โหลดหน้าใหม่ทั้งหน้า
 *   (ค่าที่พิมพ์ค้างไว้ในช่องค้นหาไม่หาย)
 */
export function AutoRefresh({ seconds = 10, label = "อัปเดตอัตโนมัติ" }: { seconds?: number; label?: string }) {
  const router = useRouter();
  const [at, setAt] = useState<Date | null>(null);

  useEffect(() => {
    const tick = () => {
      if (document.visibilityState !== "visible") return;
      router.refresh();
      setAt(new Date());
    };
    const timer = setInterval(tick, Math.max(3, seconds) * 1000);
    const onVisible = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [router, seconds]);

  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-slate-500" title={`รีเฟรชทุก ${seconds} วินาที`}>
      <span className="relative flex h-2 w-2">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-500 opacity-60" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-green-600" />
      </span>
      {label}
      {at && <span className="tnum">· {at.toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</span>}
    </span>
  );
}
