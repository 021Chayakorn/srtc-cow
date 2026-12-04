"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

/** หน้าเว็บที่ค้างจาก build เก่าจะหา Server Action ไม่เจอ — รีโหลดให้อัตโนมัติ */
function isStaleDeployment(message: string) {
  return /Server Action|Failed to find Server Action|was not found on the server/i.test(message);
}

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const stale = isStaleDeployment(error.message);
  const [counting, setCounting] = useState(stale);

  useEffect(() => {
    if (!stale) return;
    const t = setTimeout(() => window.location.reload(), 1200);
    return () => clearTimeout(t);
  }, [stale]);

  if (counting) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-xl flex-col items-center justify-center gap-4 px-5 text-center">
        <div className="text-5xl">🔄</div>
        <h2 className="text-2xl font-bold text-blue-900">กำลังโหลดหน้าใหม่...</h2>
        <p className="text-lg text-slate-700">ระบบมีการอัปเดต กรุณารอสักครู่</p>
        <button onClick={() => { setCounting(false); window.location.reload(); }} className="btn-primary">
          โหลดเดี๋ยวนี้
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-4 px-5 text-center">
      <h2 className="text-2xl font-bold text-red-700">ขออภัย เกิดข้อผิดพลาด</h2>
      <p className="text-lg text-slate-700">
        {error.message || "กรุณาลองใหม่อีกครั้ง หรือติดต่องานสหการ ที่โรงอาหาร"}
      </p>
      <button onClick={reset} className="btn-primary">ลองใหม่</button>
      <button onClick={() => window.location.reload()} className="btn-ghost">โหลดหน้าใหม่</button>
      <Link href="/" className="btn-ghost">กลับหน้าแรก</Link>
    </div>
  );
}
