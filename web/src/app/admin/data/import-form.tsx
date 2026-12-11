"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { IconAlert, IconCheckCircle, IconDownload } from "@/components/icons";

type Result = {
  yearBe: number;
  fileYearBe: number | null;
  round: string | null;
  fileRows: number;
  duplicatesInFile: number;
  inserted: number;
  updated: number;
  noDepartment: string[];
};

export default function ImportForm() {
  const router = useRouter();
  const [fileName, setFileName] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    setError(null);
    setResult(null);
    setPending(true);
    try {
      const res = await fetch("/api/admin/applicants-import", { method: "POST", body: new FormData(formEl) });
      const data = await res.json().catch(() => ({ error: "เซิร์ฟเวอร์ตอบกลับไม่ถูกต้อง" }));
      if (!res.ok) setError(data.error ?? "นำเข้าไม่สำเร็จ");
      else {
        setResult(data);
        formEl.reset();
        setFileName(null);
        router.refresh();
      }
    } catch {
      setError("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <label className="flex min-h-28 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/50 p-5 text-center transition hover:border-blue-500 hover:bg-white">
        <IconDownload size={26} className="rotate-180 text-blue-700" />
        <span className="mt-2 text-base font-semibold text-slate-800">{fileName ?? "กดเพื่อเลือกไฟล์ Excel (.xlsx)"}</span>
        <input
          type="file"
          name="file"
          accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          required
          className="sr-only"
          onChange={(e) => setFileName(e.target.files?.[0]?.name ?? null)}
        />
      </label>
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-52 flex-1">
          <label htmlFor="round" className="label">
            ชื่อรอบ <span className="font-normal text-slate-500">(ไม่บังคับ — ถ้าเว้นว่างจะอ่านจากหัวไฟล์ เช่น “รอบโควตา”)</span>
          </label>
          <input id="round" name="round" className="input" placeholder="เช่น รอบโควตา" />
        </div>
        <button className="btn-primary w-full sm:w-auto" disabled={pending || !fileName}>
          {pending ? "กำลังนำเข้า..." : "นำเข้ารายชื่อ"}
        </button>
      </div>

      {error && (
        <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-900">
          <IconAlert size={18} className="mt-0.5 text-red-700" />
          <span>{error}</span>
        </div>
      )}
      {result && (
        <div role="status" className="space-y-1 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          <div className="flex items-center gap-2 font-bold">
            <IconCheckCircle size={18} className="text-emerald-700" />
            นำเข้าเรียบร้อย — เพิ่มใหม่ <span className="tnum">{result.inserted}</span> คน · อัปเดต{" "}
            <span className="tnum">{result.updated}</span> คน
          </div>
          <div className="tnum">
            อ่านได้ {result.fileRows} แถว{result.duplicatesInFile ? ` (รหัสซ้ำในไฟล์ ${result.duplicatesInFile} แถว ใช้แถวล่าสุด)` : ""}
            {result.round ? ` · ${result.round}` : ""} · ปีการศึกษา {result.yearBe}
          </div>
          {result.fileYearBe && result.fileYearBe !== result.yearBe && (
            <div className="font-semibold text-amber-800">
              หมายเหตุ: หัวไฟล์ระบุปีการศึกษา {result.fileYearBe} แต่ระบบเปิดใช้ปี {result.yearBe}
            </div>
          )}
          {result.noDepartment.length > 0 && (
            <div className="font-semibold text-red-800">
              ไม่พบแผนกของ {result.noDepartment.length} คน (รหัส 5 หลักแรกไม่ตรงกับแผนกในระบบ) — นักเรียนกลุ่มนี้จะยังสั่งจองไม่ได้:{" "}
              <span className="tnum font-normal">{result.noDepartment.slice(0, 20).join(", ")}{result.noDepartment.length > 20 ? " …" : ""}</span>
            </div>
          )}
        </div>
      )}
    </form>
  );
}
