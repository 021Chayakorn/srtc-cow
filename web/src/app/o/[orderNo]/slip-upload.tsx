"use client";

import { useActionState, useState } from "react";
import { uploadSlipAction } from "../../actions";

export default function SlipUpload({
  orderNo,
  label = "โอนเงินเรียบร้อยแล้ว",
  compact = false,
}: {
  orderNo: string;
  label?: string;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState<string | null>(null);
  const [state, action, pending] = useActionState(
    uploadSlipAction,
    null as { error?: string; ok?: boolean } | null,
  );

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={compact ? "btn-ghost w-full" : "btn-ok w-full"}>
        {label}
      </button>
    );
  }

  return (
    <form action={action} className="space-y-4 rounded-xl border-2 border-blue-200 bg-blue-50 p-4">
      <input type="hidden" name="orderNo" value={orderNo} />
      <div>
        <span className="label">แนบรูปสลิปโอนเงิน</span>
        <label className="flex min-h-32 cursor-pointer flex-col items-center justify-center rounded-xl border-4 border-dashed border-blue-400 bg-white p-6 text-center">
          <span className="text-4xl">📷</span>
          <span className="mt-2 text-lg font-semibold text-blue-800">
            {name ?? "กดที่นี่เพื่อเลือกรูปสลิป"}
          </span>
          <input
            type="file"
            name="slip"
            accept="image/*,application/pdf"
            required
            className="sr-only"
            onChange={(e) => setName(e.target.files?.[0]?.name ?? null)}
          />
        </label>
      </div>

      {state?.error && (
        <p className="rounded-xl border-2 border-red-300 bg-white p-3 text-lg text-red-700">{state.error}</p>
      )}

      <button type="submit" className="btn-ok w-full" disabled={pending}>
        {pending ? "กำลังส่ง..." : "ยืนยันการโอนเงิน"}
      </button>
      <button type="button" className="btn-ghost w-full" onClick={() => setOpen(false)}>
        ยังไม่โอน / ปิด
      </button>
    </form>
  );
}
