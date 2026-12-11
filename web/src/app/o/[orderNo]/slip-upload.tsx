"use client";

import { useActionState, useState } from "react";
import { uploadSlipAction } from "../../actions";
import { IconAlert, IconCamera, IconCheck } from "@/components/icons";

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
    null as Awaited<ReturnType<typeof uploadSlipAction>> | null,
  );

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={compact ? "btn-ghost w-full" : "btn-ok w-full"}
      >
        {!compact && <IconCheck size={20} />}
        <span>{label}</span>
      </button>
    );
  }

  return (
    <form action={action} className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-left">
      <input type="hidden" name="orderNo" value={orderNo} />
      <div>
        <span className="label">แนบรูปสลิปโอนเงิน</span>
        <label className="flex min-h-32 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-white p-5 text-center transition hover:border-blue-500">
          <IconCamera size={28} className="text-blue-700" />
          <span className="mt-2 text-base font-semibold text-slate-800">
            {name ?? "กดเพื่อเลือกรูปสลิป"}
          </span>
          <span className="mt-1 text-xs text-slate-500">รับเฉพาะไฟล์รูป JPG, PNG, WEBP</span>
          <input
            type="file"
            name="slip"
            accept="image/jpeg,image/png,image/webp"
            required
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f && !["image/jpeg", "image/png", "image/webp"].includes(f.type)) {
                e.target.value = "";
                setName(null);
                alert("แนบได้เฉพาะไฟล์รูปภาพ (JPG, PNG, WEBP) เท่านั้น");
                return;
              }
              if (f && f.size > 8 * 1024 * 1024) {
                e.target.value = "";
                setName(null);
                alert("รูปใหญ่เกิน 8 MB กรุณาแคปหน้าจอสลิปแล้วแนบรูปที่แคปแทน");
                return;
              }
              setName(f?.name ?? null);
            }}
          />
        </label>
      </div>

      {state?.error && (
        <p role="alert" className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-800">
          <IconAlert size={16} className="text-red-600" />
          <span>{state.error}</span>
        </p>
      )}

      <button type="submit" className="btn-ok w-full" disabled={pending}>
        {pending ? "กำลังส่งสลิป..." : "ยืนยันส่งสลิป"}
      </button>
      <button type="button" className="btn-ghost w-full" onClick={() => setOpen(false)}>
        ยกเลิก
      </button>
    </form>
  );
}
