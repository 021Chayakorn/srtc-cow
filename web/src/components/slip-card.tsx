import Link from "next/link";
import { baht, thaiDateTime } from "@/lib/db";
import { approveSlipAction, rejectSlipAction } from "@/app/staff/actions";
import { IconAlert, IconCheck, IconZoomIn } from "./icons";
import { SlipPreview } from "./slip-preview";
import { levelShort } from "@/lib/level";

export type SlipRow = {
  payment_id: number;
  order_id: number;
  order_no: string;
  amount: string;
  created_at: string;
  slip_file_id: string;
  slip_ref_no: string | null;
  applicant_code: string;
  full_name: string;
  dept_name: string | null;
  level_name: string | null;
  duplicates?: string[];
};

/** สลิป 1 รายการ แบบแถวกะทัดรัด (รองรับคิวหลักร้อยใบ) — กดรูปย่อเพื่อดูเต็มใน modal */
export function SlipCard({ s }: { s: SlipRow }) {
  const dups = s.duplicates ?? [];
  return (
    <article className={`group/row px-2.5 py-2 ${dups.length ? "bg-red-50/60" : ""}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 sm:flex-nowrap">
        <SlipPreview
          fileId={s.slip_file_id}
          alt={`สลิปของ ${s.full_name}`}
          className="group relative shrink-0 cursor-zoom-in overflow-hidden rounded-md border border-slate-200 bg-slate-100 hover:border-blue-500"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/file/${s.slip_file_id}`} alt="" loading="lazy" className="h-12 w-9 object-cover" />
          <span className="absolute inset-0 flex items-center justify-center bg-slate-900/0 text-white opacity-0 transition group-hover:bg-slate-900/40 group-hover:opacity-100">
            <IconZoomIn size={16} />
          </span>
        </SlipPreview>

        <div className="min-w-[13rem] flex-1 leading-tight sm:min-w-0">
          <div className="truncate text-sm">
            <b className="text-slate-900">{s.full_name}</b>{" "}
            <span className="text-xs text-slate-500">
              <span className="tnum">{s.applicant_code}</span> · {levelShort(s.level_name)} {s.dept_name}
            </span>
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
            <Link href={`/staff/orders/${s.order_no}`} className="tnum font-semibold text-blue-700 hover:underline">
              {s.order_no}
            </Link>
            <span className="tnum">{thaiDateTime(s.created_at)}</span>
            {s.slip_ref_no && <span className="tnum">อ้างอิง {s.slip_ref_no}</span>}
            {dups.length > 0 && (
              <span className="inline-flex items-center gap-1 font-semibold text-red-700" title={`สลิปซ้ำกับ ${dups.join(", ")}`}>
                <IconAlert size={12} className="text-red-600" />
                ซ้ำ {dups.length > 2 ? `${dups.slice(0, 2).join(", ")} +${dups.length - 2}` : dups.join(", ")}
              </span>
            )}
          </div>
        </div>

        <div className="tnum ml-auto shrink-0 text-right text-base font-bold text-blue-900">{baht(s.amount)} ฿</div>

        <div className="flex shrink-0 items-center gap-1.5">
          <form action={approveSlipAction}>
            <input type="hidden" name="paymentId" value={s.payment_id} />
            <button className="btn-ok btn-sm px-3" title="อนุมัติและออกใบเสร็จ">
              <IconCheck size={16} />
              <span>อนุมัติ</span>
            </button>
          </form>
          <details>
            <summary className="btn-sm flex cursor-pointer list-none items-center justify-center rounded-xl border border-red-300 bg-white px-3 font-semibold text-red-700 hover:bg-red-50 in-open:bg-red-50 [&::-webkit-details-marker]:hidden">
              ปฏิเสธ
            </summary>
          </details>
        </div>
      </div>
      <form
        action={rejectSlipAction}
        className="mt-2 hidden flex-wrap items-center gap-2 rounded-lg border border-red-200 bg-white p-2 group-has-[details[open]]/row:flex"
      >
        <input type="hidden" name="paymentId" value={s.payment_id} />
        <label className="text-sm font-semibold text-red-800" htmlFor={`reason-${s.payment_id}`}>
          เหตุผลที่ปฏิเสธ
        </label>
        <input id={`reason-${s.payment_id}`} name="reason" placeholder="เช่น ยอดเงินไม่ตรง / สลิปไม่ชัด" className="input btn-sm min-w-0 flex-1" autoComplete="off" />
        <button className="btn-danger btn-sm">ยืนยันปฏิเสธ</button>
      </form>
    </article>
  );
}
