"use client";

import { useEffect, useState } from "react";

export default function AdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const stale = /Server Action|was not found on the server/i.test(error.message);
  const [reloading, setReloading] = useState(stale);

  useEffect(() => {
    if (!stale) return;
    const t = setTimeout(() => window.location.reload(), 1200);
    return () => clearTimeout(t);
  }, [stale]);

  if (reloading) {
    return (
      <div className="card space-y-3 text-center">
        <div className="text-4xl">🔄</div>
        <h2 className="text-xl font-bold text-blue-900">ระบบมีการอัปเดต กำลังโหลดหน้าใหม่...</h2>
        <button onClick={() => { setReloading(false); window.location.reload(); }} className="btn-primary">
          โหลดเดี๋ยวนี้
        </button>
      </div>
    );
  }

  return (
    <div className="card space-y-4">
      <h2 className="text-2xl font-bold text-red-700">ทำรายการไม่สำเร็จ</h2>
      <p className="text-lg text-slate-800">{error.message || "เกิดข้อผิดพลาดที่ไม่คาดคิด"}</p>
      <div className="flex gap-3">
        <button onClick={reset} className="btn-primary">ลองใหม่อีกครั้ง</button>
        <button onClick={() => window.location.reload()} className="btn-ghost">โหลดหน้าใหม่</button>
      </div>
    </div>
  );
}
