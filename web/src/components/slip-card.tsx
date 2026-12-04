import Link from "next/link";
import { baht, thaiDateTime } from "@/lib/db";
import { approveSlipAction, rejectSlipAction } from "@/app/staff/actions";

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
    <div className="card">
      <div className="flex flex-wrap gap-5">
        <a href={`/api/file/${s.slip_file_id}`} target="_blank" rel="noreferrer" className="shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/api/file/${s.slip_file_id}`}
            alt={`สลิปของ ${s.full_name}`}
            className="h-64 w-48 rounded-xl border-2 border-slate-300 object-cover"
          />
          <div className="mt-1 text-center text-sm text-blue-700 underline">กดเพื่อดูเต็มรูป</div>
        </a>

        <div className="min-w-64 flex-1 space-y-1">
          <div className="text-xl font-bold">{s.full_name}</div>
          <div className="text-base text-slate-600">
            รหัส {s.applicant_code} · {s.level_name} {s.dept_name}
          </div>
          <div className="text-base text-slate-600">
            ใบสั่งจอง{" "}
            <Link href={`/staff/orders/${s.order_no}`} className="font-semibold text-blue-700 underline">
              {s.order_no}
            </Link>
          </div>
          <div className="text-3xl font-bold text-blue-900">{baht(s.amount)} บาท</div>
          <div className="text-base text-slate-500">ส่งเมื่อ {thaiDateTime(s.created_at)}</div>
          {s.slip_ref_no && <div className="text-base">เลขอ้างอิง: {s.slip_ref_no}</div>}

          {duplicates.length > 0 && (
            <div className="rounded-lg border-2 border-red-300 bg-red-50 p-2 text-base font-semibold text-red-800">
              ⚠ สลิปนี้ซ้ำกับใบสั่งจอง {duplicates.join(", ")}
            </div>
          )}

          <div className="flex flex-wrap gap-3 pt-3">
            <form action={approveSlipAction}>
              <input type="hidden" name="paymentId" value={s.payment_id} />
              <button className="btn-ok">อนุมัติ และออกใบเสร็จ</button>
            </form>
            <form action={rejectSlipAction} className="flex items-center gap-2">
              <input type="hidden" name="paymentId" value={s.payment_id} />
              <input name="reason" placeholder="เหตุผลที่ปฏิเสธ" className="input btn-sm w-56 text-base" />
              <button className="btn-danger btn-sm">ปฏิเสธ</button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
