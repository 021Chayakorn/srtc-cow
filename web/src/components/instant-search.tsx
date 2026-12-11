"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

export type DeptOption = { value: string; label: string; group: string };

/**
 * ช่องค้นหาแบบพิมพ์แล้วขึ้นทันที (หน่วง 300ms) + เลือกแผนกแล้วกรองทันที
 * อัปเดตพารามิเตอร์ใน URL แบบ replace (ไม่เพิ่มประวัติ) และรีเซ็ตเลขหน้าทุกครั้ง
 * กด "/" เพื่อโฟกัสช่องค้นหา, Esc เพื่อล้าง
 */
export function InstantSearch({
  qKey = "q",
  pageKey = "page",
  deptKey = "dept",
  depts,
  placeholder = "พิมพ์ชื่อ, รหัสผู้สมัคร หรือเลขใบสั่งจอง",
  label = "ค้นหา",
  allLabel = "ทุกแผนก",
  hotkey = true,
}: {
  qKey?: string;
  pageKey?: string;
  deptKey?: string;
  depts?: DeptOption[];
  placeholder?: string;
  label?: string;
  allLabel?: string;
  hotkey?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();
  const [q, setQ] = useState(params.get(qKey) ?? "");
  const dept = params.get(deptKey) ?? "";
  const input = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const push = (changes: Record<string, string>) => {
    const p = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(changes)) {
      if (v) p.set(k, v);
      else p.delete(k);
    }
    p.delete(pageKey);
    const s = p.toString();
    start(() => router.replace(s ? `${pathname}?${s}` : pathname, { scroll: false }));
  };

  const onType = (v: string) => {
    setQ(v);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => push({ [qKey]: v.trim() }), 300);
  };

  useEffect(() => {
    if (!hotkey) return;
    const h = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.key === "/" && !(t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable))) {
        e.preventDefault();
        input.current?.focus();
        input.current?.select();
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [hotkey]);

  const groups = depts ? [...new Set(depts.map((d) => d.group))] : [];

  return (
    <div className="card flex flex-col gap-2 p-3 sm:flex-row sm:items-center">
      {depts && (
        <select
          aria-label="แผนกวิชา"
          value={dept}
          onChange={(e) => push({ [deptKey]: e.target.value })}
          className="input sm:w-64 sm:flex-none"
        >
          <option value="">— {allLabel} —</option>
          {groups.map((g) => (
            <optgroup key={g} label={g}>
              {depts.filter((d) => d.group === g).map((d) => (
                <option key={d.value} value={d.value}>{d.label}</option>
              ))}
            </optgroup>
          ))}
        </select>
      )}
      <div className="relative min-w-0 flex-1">
        <svg className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <input
          ref={input}
          type="search"
          aria-label={label}
          value={q}
          onChange={(e) => onType(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              if (timer.current) clearTimeout(timer.current);
              push({ [qKey]: q.trim() });
            }
            if (e.key === "Escape" && q) onType("");
          }}
          placeholder={placeholder}
          className="input w-full pr-20 pl-10"
          autoComplete="off"
          enterKeyHint="search"
        />
        <div className="absolute top-1/2 right-2 flex -translate-y-1/2 items-center gap-1">
          {pending && <span className="h-4 w-4 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" aria-label="กำลังค้นหา" />}
          {q && (
            <button type="button" onClick={() => onType("")} className="rounded px-1.5 text-lg leading-none text-slate-400 hover:text-slate-700" aria-label="ล้างคำค้น">
              ×
            </button>
          )}
          {hotkey && !q && !pending && (
            <kbd className="hidden rounded border border-slate-300 px-1.5 text-xs text-slate-400 sm:inline">/</kbd>
          )}
        </div>
      </div>
      {(q || dept) && (
        <button type="button" onClick={() => { setQ(""); push({ [qKey]: "", [deptKey]: "" }); }} className="btn-ghost btn-sm shrink-0">
          ล้างทั้งหมด
        </button>
      )}
    </div>
  );
}

