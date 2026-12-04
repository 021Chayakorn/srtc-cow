"use client";

import Link from "next/link";

export default function PrintButton({ backHref }: { backHref: string }) {
  return (
    <div className="no-print mt-6 flex gap-3">
      <button type="button" onClick={() => window.print()} className="btn-primary flex-1">
        พิมพ์ / บันทึก PDF
      </button>
      <Link href={backHref} className="btn-ghost flex-1">
        กลับ
      </Link>
    </div>
  );
}
