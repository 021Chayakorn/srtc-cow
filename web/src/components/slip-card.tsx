import Link from "next/link";
import { baht, thaiDateTime } from "@/lib/db";
import { approveSlipAction, rejectSlipAction } from "@/app/staff/actions";
import { IconAlert, IconCheck, IconZoomIn } from "./icons";
import { SlipPreview } from "./slip-preview";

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
};

export function SlipCard({ s, duplicates = [] }: { s: SlipRow; duplicates?: string[] }) {
  return (
    <article className="card p-4 sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row">
        <SlipPreview
          fileId={s.slip_file_id}
          alt={`สลิปของ ${s.full_name}`}
          className="group mx-auto block shrink-0 cursor-zoom-in sm:mx-0"
        >
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100 transition group-hover:border-blue-500">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/api/file/${s.slip_file_id}`}
              alt={`สลิปของ ${s.full_name}`}
              loading="lazy"
              className="h-60 w-44 object-cover"
            />
          </div>
          <div className="mt-1.5 flex items-center justify-center gap-1.5 text-sm font-medium text-blue-700 group-hover:underline">
            <IconZoomIn size={16} />
            <span>ดูเต็มรูป</span>
          </div>
        </SlipPreview>

        <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
          <div className="space-y-2">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="text-lg font-bold text-slate-900">{s.full_name}</h3>
                <p className="text-sm text-slate-600">
                  รหัส <span className="tnum font-semibold text-slate-800">{s.applicant_code}</span> · {s.level_name}{" "}
                  {s.dept_name}
                </p>
              </div>
              <div className="text-right">
                <div className="text-xs text-slate-500">ยอดโอน</div>
                <div className="tnum text-2xl font-bold text-blue-900">{baht(s.amount)} ฿</div>
              </div>
            </div>

            <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-600">
              <span>
                ใบสั่งจอง{" "}
                <Link href={`/staff/orders/${s.order_no}`} className="tnum font-semibold text-blue-700 hover:underline">
                  {s.order_no}
                </Link>
              </span>
              <span>ส่งเมื่อ {thaiDateTime(s.created_at)}</span>
              {s.slip_ref_no && (
                <span>
                  อ้างอิง <b className="tnum">{s.slip_ref_no}</b>
                </span>
              )}
            </div>

            {duplicates.length > 0 && (
              <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-800">
                <IconAlert size={18} className="mt-0.5 text-red-600" />
                <span>สลิปซ้ำกับใบสั่งจอง {duplicates.join(", ")}</span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 border-t border-slate-100 pt-3">
            <form action={approveSlipAction}>
              <input type="hidden" name="paymentId" value={s.payment_id} />
              <button className="btn-ok btn-sm">
                <IconCheck size={18} />
                <span>อนุมัติและออกใบเสร็จ</span>
              </button>
            </form>
            <form action={rejectSlipAction} className="flex flex-1 flex-wrap items-center gap-2 sm:justify-end">
              <input type="hidden" name="paymentId" value={s.payment_id} />
              <input
                name="reason"
                placeholder="เหตุผลที่ปฏิเสธ"
                className="input btn-sm min-w-44 flex-1 sm:max-w-xs"
              />
              <button className="btn-danger btn-sm">ปฏิเสธ</button>
            </form>
          </div>
        </div>
      </div>
    </article>
  );
}
