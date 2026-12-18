"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

/** สั่งพิมพ์ใบเสร็จผ่าน iframe ที่ซ่อนไว้ — พิมพ์ได้ทันทีโดยไม่ต้องออกจากหน้าเดิม */
function usePrintReceipt() {
  const frame = useRef<HTMLIFrameElement | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => () => frame.current?.remove(), []);
  const print = (orderNo: string) => {
    frame.current?.remove();
    const f = document.createElement("iframe");
    f.style.cssText = "position:fixed;left:-10000px;top:0;width:820px;height:1160px;border:0;visibility:hidden"; // กว้างเท่า A4 ให้วัดขนาดได้ตรง
    f.src = `/o/${encodeURIComponent(orderNo)}/receipt`;
    setBusy(true);
    f.onload = () => {
      setBusy(false);
      try {
        f.contentWindow?.focus();
        f.contentWindow?.print();
      } catch {
        window.open(f.src, "_blank");
      }
    };
    document.body.appendChild(f);
    frame.current = f;
  };
  return { print, busy };
}

/**
 * แถบแจ้งผลด้านบน
 * - ?flash=...   ทำรายการไม่สำเร็จ (มาจาก guard())
 * - ?receipt=เลขใบสั่งจอง  อนุมัติ/รับเงินแล้ว พร้อมปุ่มพิมพ์ใบเสร็จ
 */
export function Flash() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { print, busy } = usePrintReceipt();
  const msg = params.get("flash");
  const receipt = params.get("receipt");
  const change = params.get("change");
  if (!msg && !receipt) return null;

  const close = () => {
    const p = new URLSearchParams(params.toString());
    p.delete("flash");
    p.delete("receipt");
    p.delete("change");
    const s = p.toString();
    router.replace(s ? `${pathname}?${s}` : pathname, { scroll: false });
  };

  if (msg) {
    return (
      <div role="alert" className="no-print fixed inset-x-0 top-3 z-50 mx-auto flex w-[calc(100%-1.5rem)] max-w-lg items-start gap-3 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800 shadow-lg">
        <span className="mt-0.5 text-lg leading-none">⚠</span>
        <span className="flex-1">{msg}</span>
        <button type="button" onClick={close} className="text-lg leading-none text-red-500 hover:text-red-800" aria-label="ปิด">
          ×
        </button>
      </div>
    );
  }

  return (
    <div role="status" className="no-print fixed inset-x-0 top-3 z-50 mx-auto flex w-[calc(100%-1.5rem)] max-w-lg flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 shadow-lg">
      <span className="text-lg leading-none">✓</span>
      <span className="min-w-0 flex-1 font-semibold">
        อนุมัติแล้ว ออกใบเสร็จให้ <span className="tnum">{receipt}</span>
        {change && Number(change) > 0 && (
          <span className="mt-1 block text-base font-bold text-amber-800">
            เงินทอน{" "}
            <span className="tnum">
              {Number(change).toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>{" "}
            บาท
          </span>
        )}
      </span>
      <button type="button" onClick={() => print(receipt!)} disabled={busy} className="btn-ok btn-sm" autoFocus>
        {busy ? "กำลังเตรียม..." : "🖨 พิมพ์ใบเสร็จ"}
      </button>
      <button type="button" onClick={close} className="text-lg leading-none text-emerald-600 hover:text-emerald-900" aria-label="ปิด">
        ×
      </button>
    </div>
  );
}
