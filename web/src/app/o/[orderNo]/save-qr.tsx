"use client";

import { IconDownload } from "@/components/icons";

export default function SaveQr({ src, orderNo, amount }: { src: string; orderNo: string; amount: string }) {
  return (
    <div className="space-y-3">
      <div className="mx-auto max-w-[260px] overflow-hidden rounded-xl border border-slate-200 bg-white p-2.5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={`คิวอาร์พร้อมเพย์ ${amount} บาท`} className="mx-auto w-full rounded-lg" />
      </div>
      <a href={src} download={`promptpay-${orderNo}.png`} className="btn-ghost w-full">
        <IconDownload size={20} />
        <span>แคปหน้าจอไม่ได้ กดบันทึกรูป QR ลงเครื่อง</span>
      </a>
    </div>
  );
}
