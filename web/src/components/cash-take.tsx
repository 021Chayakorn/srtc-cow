"use client";

import { useState } from "react";
import { confirmCashAction } from "@/app/staff/actions";
import { IconCheck } from "./icons";

const money = (n: number) =>
  n.toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** ปุ่มรับเงินสด + ช่องกรอกเงินที่รับมา คำนวณเงินทอนให้เห็นทันทีก่อนกดยืนยัน */
export function CashTake({ orderId, due }: { orderId: number; due: number }) {
  const [received, setReceived] = useState("");
  const value = Number(received.replace(/,/g, ""));
  const valid = received.trim() !== "" && Number.isFinite(value);
  const change = valid ? value - due : 0;
  const short = valid && change < 0;

  // ปุ่มลัดแบงก์ที่ใช้บ่อย เฉพาะใบที่ยังจ่ายไม่พอ
  const quick = [due, Math.ceil(due / 100) * 100, 500, 1000].filter(
    (v, i, arr) => v >= due && arr.indexOf(v) === i,
  );

  return (
    <form action={confirmCashAction} className="flex flex-wrap items-center justify-end gap-1.5">
      <input type="hidden" name="orderId" value={orderId} />

      <span className="flex items-center gap-1">
        {quick.slice(0, 3).map((v) => (
          <button
            key={v}
            type="button"
            onClick={() => setReceived(String(v))}
            className="tnum rounded-md border border-slate-300 bg-white px-1.5 py-1 text-xs text-slate-700 hover:bg-slate-100"
            title={`รับมา ${money(v)} บาท`}
          >
            {v}
          </button>
        ))}
        <input
          name="received"
          value={received}
          onChange={(e) => setReceived(e.target.value)}
          inputMode="decimal"
          placeholder="รับมา"
          aria-label="เงินที่รับมา (บาท)"
          className="input tnum btn-sm w-24 text-right"
        />
      </span>

      <span
        className={`tnum w-28 text-right text-xs font-semibold ${
          short ? "text-red-600" : change > 0 ? "text-amber-700" : "text-slate-400"
        }`}
      >
        {!valid ? "ทอน —" : short ? `ขาด ${money(-change)}` : `ทอน ${money(change)}`}
      </span>

      <button className="btn-ok btn-sm px-3" disabled={short} title="รับเงินสดและออกใบเสร็จ">
        <IconCheck size={16} />
        <span>รับเงินสด</span>
      </button>
    </form>
  );
}
