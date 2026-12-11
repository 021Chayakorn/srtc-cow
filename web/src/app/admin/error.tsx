"use client";

import { useEffect, useState } from "react";
import { IconAlert, IconRefresh } from "@/components/icons";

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
        <div className="flex justify-center text-blue-700"><IconRefresh size={32} /></div>
        <h2 className="text-lg font-bold text-slate-900">ระบบมีการอัปเดต กำลังโหลดหน้าใหม่...</h2>
        <button onClick={() => { setReloading(false); window.location.reload(); }} className="btn-primary btn-sm">
          โหลดเดี๋ยวนี้
        </button>
      </div>
    );
  }

  return (
    <div className="card space-y-3 border-red-200">
      <div className="flex items-center gap-2 text-red-700">
        <IconAlert size={22} />
        <h2 className="text-xl font-bold">ทำรายการไม่สำเร็จ</h2>
      </div>
      <p className="text-base text-slate-700">{/[\u0E00-\u0E7F]/.test(error.message ?? "") ? error.message : "ทำรายการไม่สำเร็จ กรุณาลองใหม่อีกครั้ง"}</p>
      <div className="flex flex-wrap gap-2">
        <button onClick={reset} className="btn-primary btn-sm">ลองใหม่</button>
        <button onClick={() => window.location.reload()} className="btn-ghost btn-sm">โหลดหน้าใหม่</button>
      </div>
    </div>
  );
}
