"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { IconAlert, IconCheckCircle, IconDownload } from "@/components/icons";
import type { ResetCounts } from "@/lib/applicant-admin";

export default function ResetForm({ counts }: { counts: ResetCounts }) {
  const router = useRouter();
  const [confirm, setConfirm] = useState("");
  const [pending, setPending] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!window.confirm("ยืนยันลบข้อมูลทั้งหมดจริงหรือไม่? การลบนี้ย้อนกลับไม่ได้")) return;
    setMsg(null);
    setPending(true);
    try {
      const res = await fetch("/api/admin/reset", { method: "POST", body: new FormData(e.currentTarget) });
      const data = await res.json().catch(() => ({ error: "เซิร์ฟเวอร์ตอบกลับไม่ถูกต้อง" }));
      if (!res.ok) setMsg({ ok: false, text: data.error ?? "รีเซ็ตไม่สำเร็จ" });
      else {
        setMsg({
          ok: true,
          text: `ลบแล้ว: นักเรียน ${data.applicants} คน · ใบสั่งจอง ${data.orders} ใบ · การชำระเงิน ${data.payments} รายการ · ไฟล์ ${data.files} ไฟล์ — นำเข้ารายชื่อใหม่ได้ที่ด้านบน`,
        });
        setConfirm("");
        router.refresh();
      }
    } catch {
      setMsg({ ok: false, text: "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้" });
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          ["นักเรียน", counts.applicants, "คน"],
          ["ใบสั่งจอง", counts.orders, "ใบ"],
          ["การชำระเงิน", counts.payments, "รายการ"],
          ["ไฟล์สลิป/ใบเสร็จ", counts.files, "ไฟล์"],
        ].map(([label, n, unit]) => (
          <div key={label as string} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
            <div className="text-xs text-slate-500">{label}</div>
            <div className="tnum text-lg font-bold text-slate-900">
              {n} <span className="text-sm font-normal text-slate-500">{unit}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        <IconAlert size={18} className="text-amber-700" />
        <span className="flex-1">ลบแล้วกู้คืนไม่ได้ — แนะนำให้ดาวน์โหลดไฟล์สำรองเก็บไว้ก่อน</span>
        <a href="/api/admin/backup" className="btn-ghost btn-sm">
          <IconDownload size={16} /> สำรอง .sql
        </a>
        <a href="/api/admin/backup?format=csv" className="btn-ghost btn-sm">
          <IconDownload size={16} /> รายการสั่งจอง .csv
        </a>
      </div>

      <div>
        <label htmlFor="reset-confirm" className="label">
          พิมพ์คำว่า <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-red-700">RESET</code> เพื่อยืนยัน
        </label>
        <input
          id="reset-confirm"
          name="confirm"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          placeholder="RESET"
          autoComplete="off"
          className="input font-mono"
        />
      </div>

      {msg && (
        <div
          role={msg.ok ? "status" : "alert"}
          className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm font-semibold ${
            msg.ok ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-red-200 bg-red-50 text-red-900"
          }`}
        >
          {msg.ok ? <IconCheckCircle size={18} className="mt-0.5 text-emerald-700" /> : <IconAlert size={18} className="mt-0.5 text-red-700" />}
          <span>{msg.text}</span>
        </div>
      )}

      <button type="submit" className="btn-danger w-full sm:w-auto" disabled={pending || confirm.trim() !== "RESET"}>
        {pending ? "กำลังลบข้อมูล..." : "ลบข้อมูลทั้งหมด"}
      </button>
    </form>
  );
}
