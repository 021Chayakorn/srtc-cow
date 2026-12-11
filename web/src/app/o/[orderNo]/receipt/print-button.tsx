"use client";

import Link from "next/link";
import { IconArrowLeft, IconPrinter } from "@/components/icons";

export default function PrintButton({ backHref }: { backHref: string }) {
  return (
    <div className="no-print mt-5 flex flex-col gap-2.5 sm:flex-row">
      <button type="button" onClick={() => window.print()} className="btn-primary flex-1">
        <IconPrinter size={20} />
        <span>พิมพ์ / บันทึก PDF</span>
      </button>
      <Link href={backHref} className="btn-ghost flex-1">
        <IconArrowLeft size={20} />
        <span>กลับ</span>
      </Link>
    </div>
  );
}

