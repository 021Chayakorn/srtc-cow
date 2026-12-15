"use client";

import { useEffect, useRef, useState } from "react";
import { IconAlert } from "@/components/icons";

type Hit = {
  applicant_code: string;
  full_name: string;
  dept_name: string | null;
  level_short: string | null;
  bound: boolean;
};

/** ตัวเน้นส่วนที่ตรงกับคำค้น (ขึ้นต้นด้วย) */
function Highlight({ text, q }: { text: string; q: string }) {
  const i = q ? text.indexOf(q) : -1;
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <mark className="rounded bg-yellow-200 px-0.5 text-inherit dark:bg-yellow-500/40">{text.slice(i, i + q.length)}</mark>
      {text.slice(i + q.length)}
    </>
  );
}

/**
 * ค้นหาชื่อตัวเองแล้วเติมรหัสผู้สมัครให้อัตโนมัติ
 * พิมพ์ได้ทั้งชื่อ (มี/ไม่มีคำนำหน้า), นามสกุล หรือรหัสผู้สมัคร — ค้นแบบขึ้นต้นด้วย
 */
export default function NameSearch({ onPick }: { onPick: (code: string, name: string) => void }) {
  const [q, setQ] = useState("");
  const [items, setItems] = useState<Hit[]>([]);
  const [state, setState] = useState<"idle" | "loading" | "empty" | "error">("idle");
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const run = (value: string) => {
    setQ(value);
    if (timer.current) clearTimeout(timer.current);
    if (value.trim().length < 2) {
      setItems([]);
      setState("idle");
      return;
    }
    setState("loading");
    setOpen(true);
    timer.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/applicant-search?q=${encodeURIComponent(value.trim())}`);
        if (!res.ok) throw new Error(String(res.status));
        const data: { items?: Hit[] } = await res.json();
        setItems(data.items ?? []);
        setState((data.items ?? []).length ? "idle" : "empty");
      } catch {
        setItems([]);
        setState("error");
      }
    }, 300);
  };

  return (
    <div ref={box} className="relative">
      <label htmlFor="namesearch" className="label">
        ค้นหาชื่อตัวเอง <span className="font-normal text-slate-500">(ถ้าจำรหัสไม่ได้)</span>
      </label>
      <input
        id="namesearch"
        value={q}
        onChange={(e) => run(e.target.value)}
        onFocus={() => items.length && setOpen(true)}
        type="search"
        autoComplete="off"
        placeholder="พิมพ์ชื่อ นามสกุล หรือรหัส"
        className="input py-3 text-lg"
      />
      <p className="mt-1.5 text-xs sm:text-sm">
        พิมพ์อย่างน้อย 2 ตัวอักษร เช่น “สมชาย” หรือ “นายสมชาย” แล้วกดเลือกชื่อตัวเอง
      </p>

      {open && (state !== "idle" || items.length > 0) && (
        <div className="absolute z-20 mt-1 w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900">
          {state === "loading" && <div className="p-3 text-sm text-slate-500">กำลังค้นหา...</div>}

          {state === "empty" && (
            <div className="flex items-start gap-2 p-3 text-sm text-slate-600 dark:text-slate-300">
              <IconAlert size={16} className="mt-0.5 text-amber-500" />
              <span>ไม่พบชื่อนี้ ลองพิมพ์เฉพาะชื่อจริงโดยไม่ต้องใส่คำนำหน้า หรือติดต่องานสหการ</span>
            </div>
          )}

          {state === "error" && (
            <div className="p-3 text-sm text-red-700">ค้นหาไม่สำเร็จ กรุณาลองใหม่อีกครั้ง</div>
          )}

          {items.length > 0 && (
            <ul className="max-h-72 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
              {items.map((h) => (
                <li key={h.applicant_code}>
                  <button
                    type="button"
                    onClick={() => {
                      onPick(h.applicant_code, h.full_name);
                      setOpen(false);
                      setQ(h.full_name);
                    }}
                    className="flex w-full flex-col items-start gap-0.5 px-3 py-2.5 text-left hover:bg-blue-50 dark:hover:bg-slate-800"
                  >
                    <span className="font-semibold">
                      <Highlight text={h.full_name} q={q.trim()} />
                    </span>
                    <span className="text-xs text-slate-500">
                      {h.level_short} {h.dept_name} · รหัส {h.applicant_code}
                      {h.bound && " · ลงทะเบียนเบอร์แล้ว"}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
