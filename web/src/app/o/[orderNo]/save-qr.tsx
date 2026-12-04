"use client";

export default function SaveQr({ src, orderNo, amount }: { src: string; orderNo: string; amount: string }) {
  return (
    <div className="space-y-3">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={`คิวอาร์พร้อมเพย์ ${amount} บาท`} className="mx-auto w-full max-w-xs rounded-xl border-4 border-blue-700" />
      <a href={src} download={`promptpay-${orderNo}.png`} className="btn-primary w-full">
        บันทึกรูป QR ลงเครื่อง
      </a>
    </div>
  );
}
