"use client";

import { useState, type FormEvent } from "react";
import { IconAlert, IconCheckCircle, IconDatabase } from "@/components/icons";

export default function RestoreForm() {
  const [fileName, setFileName] = useState<string | null>(null);
  const [confirm, setConfirm] = useState("");
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setResult(null);
    setPending(true);
    try {
      const fd = new FormData(e.currentTarget);
      const res = await fetch("/api/admin/restore", { method: "POST", body: fd });
      const text = await res.text();
      setResult({ ok: res.ok, text: text || (res.ok ? "กู้คืนข้อมูลเรียบร้อย" : "กู้คืนข้อมูลไม่สำเร็จ") });
      if (res.ok) {
        setConfirm("");
        setFileName(null);
        e.currentTarget.reset();
      }
    } catch {
      setResult({ ok: false, text: "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้" });
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        <IconAlert size={18} className="mt-0.5 text-amber-700" />
        <span>
          คำเตือน: การกู้คืนฐานข้อมูลจะเขียนทับข้อมูลในระบบ กรุณาตรวจสอบไฟล์ <code className="font-mono">.sql</code> ให้ถูกต้องก่อนดำเนินการ
        </span>
      </div>

      <div>
        <span className="label">เลือกไฟล์สำรอง (.sql)</span>
        <label className="flex min-h-28 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/50 p-5 text-center transition hover:border-blue-500 hover:bg-white">
          <IconDatabase size={26} className="text-blue-700" />
          <span className="mt-2 text-base font-semibold text-slate-800">
            {fileName ?? "กดเพื่อเลือกไฟล์ .sql"}
          </span>
          <input
            type="file"
            name="dump"
            accept=".sql,text/plain,application/sql"
            required
            className="sr-only"
            onChange={(e) => setFileName(e.target.files?.[0]?.name ?? null)}
          />
        </label>
      </div>

      <div>
        <label htmlFor="confirm" className="label">
          พิมพ์คำว่า <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-red-700">RESTORE</code> เพื่อยืนยัน
        </label>
        <input
          id="confirm"
          name="confirm"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          placeholder="RESTORE"
          autoComplete="off"
          className="input font-mono"
          required
        />
      </div>

      {result && (
        <div
          role={result.ok ? "status" : "alert"}
          className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm font-semibold ${
            result.ok
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-red-200 bg-red-50 text-red-900"
          }`}
        >
          {result.ok ? (
            <IconCheckCircle size={18} className="mt-0.5 text-emerald-700" />
          ) : (
            <IconAlert size={18} className="mt-0.5 text-red-700" />
          )}
          <span>{result.text}</span>
        </div>
      )}

      <button
        type="submit"
        className="btn-danger w-full sm:w-auto"
        disabled={pending || confirm.trim() !== "RESTORE" || !fileName}
      >
        {pending ? "กำลังกู้คืนข้อมูล..." : "ยืนยันกู้คืนฐานข้อมูล"}
      </button>
    </form>
  );
}
