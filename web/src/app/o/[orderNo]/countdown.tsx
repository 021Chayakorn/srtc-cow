"use client";

import { useEffect, useState } from "react";

/**
 * นับถอยหลังเวลาที่เหลือก่อนหมดกำหนดชำระ (เดินทุกวินาที)
 */
export default function Countdown({ expiresAt }: { expiresAt: string }) {
  const [left, setLeft] = useState<number | null>(null);

  useEffect(() => {
    const target = new Date(expiresAt).getTime();
    const tick = () => setLeft(Math.max(0, target - Date.now()));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [expiresAt]);

  if (left === null) return null;

  if (left === 0) {
    return <div className="mt-1 font-bold text-red-700">หมดเวลาชำระแล้ว กรุณาติดต่องานสหการ</div>;
  }

  const s = Math.floor(left / 1000);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  const urgent = left < 60 * 60 * 1000;

  return (
    <div className="mt-1" aria-live="off">
      เหลือเวลา{" "}
      <b className={`tnum text-lg ${urgent ? "text-red-700" : ""}`}>
        {d > 0 && `${d} วัน `}
        {pad(h)}:{pad(m)}:{pad(sec)}
      </b>{" "}
      <span className="text-sm">{d > 0 ? "(ชม.:นาที:วินาที)" : "ชม.:นาที:วินาที"}</span>
    </div>
  );
}
