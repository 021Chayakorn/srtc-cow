"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { IconAlert, IconRefresh } from "@/components/icons";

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
      <div className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-4 py-10">
        <div className="card w-full space-y-4 text-center">
          <div className="flex justify-center text-blue-700">
            <IconRefresh size={36} />
          </div>
          <h2 className="text-xl font-bold text-slate-900">กำลังโหลดหน้าใหม่...</h2>
          <p className="text-base text-slate-600">ระบบมีการอัปเดต กรุณารอสักครู่</p>
          <button onClick={() => { setCounting(false); window.location.reload(); }} className="btn-primary w-full">
            โหลดเดี๋ยวนี้
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-4 py-10">
      <div className="card w-full space-y-4 text-center">
        <div className="flex justify-center text-red-600">
          <IconAlert size={36} />
        </div>
        <h2 className="text-xl font-bold text-slate-900">เกิดข้อผิดพลาด</h2>
        <p className="text-base text-slate-600">
          {/[\u0E00-\u0E7F]/.test(error.message ?? "")
            ? error.message
            : "ทำรายการไม่สำเร็จ กรุณากด “ลองใหม่” หรือโหลดหน้าใหม่ หากยังไม่ได้กรุณาติดต่องานสหการ"}
        </p>
        {error.digest && <p className="text-xs text-slate-400">รหัสอ้างอิง: {error.digest}</p>}
        <div className="space-y-2.5 pt-1">
          <button onClick={reset} className="btn-primary w-full">ลองใหม่</button>
          <button onClick={() => window.location.reload()} className="btn-ghost w-full">โหลดหน้าใหม่</button>
          <Link href="/" className="btn-ghost w-full">กลับหน้าแรก</Link>
        </div>
      </div>
    </div>
  );
}
