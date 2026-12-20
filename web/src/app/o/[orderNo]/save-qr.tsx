"use client";

import { IconDownload } from "@/components/icons";

export default function SaveQr({ src, orderNo, amount }: { src: string; orderNo: string; amount: string }) {
  return (
    <div className="space-y-4">
      {/* คำสั่งหลัก — ตัวใหญ่ คอนทราสต์สูง ให้ผู้สูงอายุอ่านง่ายและเห็นก่อนอย่างอื่น */}
      <div className="rounded-2xl border-4 border-amber-400 bg-amber-50 p-4 text-center dark:bg-amber-950/40">
        <div className="text-2xl font-extrabold leading-snug text-amber-900 dark:text-amber-200 sm:text-3xl">
          กรุณาแคปหน้าจอ
        </div>
        <div className="mt-1 text-lg font-semibold text-amber-900 dark:text-amber-200 sm:text-xl">
          เก็บรูป QR นี้ไว้ก่อน แล้วค่อยเปิดแอปธนาคาร
        </div>
      </div>

      <div className="mx-auto max-w-[280px] overflow-hidden rounded-xl border border-slate-200 bg-white p-2.5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={`คิวอาร์พร้อมเพย์ ${amount} บาท`} className="mx-auto w-full rounded-lg" />
      </div>

      <ol className="mx-auto max-w-md space-y-2 text-lg font-semibold text-slate-800 dark:text-slate-100">
        {[
          "แคปหน้าจอ (บันทึกภาพหน้าจอ) เก็บรูป QR ไว้",
          "เปิดแอปธนาคาร เลือกสแกน แล้วเลือกรูปที่แคปไว้",
          "โอนเงินแล้วกลับมากดปุ่มสีเขียวด้านล่าง เพื่อส่งสลิป",
        ].map((t, i) => (
          <li key={i} className="flex items-start gap-3">
            <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-blue-700 text-base font-bold text-white">
              {i + 1}
            </span>
            <span>{t}</span>
          </li>
        ))}
      </ol>

      <a href={src} download={`promptpay-${orderNo}.png`} className="btn-ghost w-full">
        <IconDownload size={20} />
        <span>แคปหน้าจอไม่เป็น กดบันทึกรูป QR ลงเครื่อง</span>
      </a>
    </div>
  );
}
