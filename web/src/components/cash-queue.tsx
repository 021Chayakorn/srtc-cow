import Link from "next/link";
import { baht, thaiDateTime } from "@/lib/db";
import { confirmCashAction } from "@/app/staff/actions";
import { levelShort } from "@/lib/level";
import { IconCheck, IconAlert } from "./icons";
import { InstantSearch } from "./instant-search";
import { Alert } from "./ui";
import { Pager } from "./pager";
import type { CashRow } from "@/lib/staff-data";

export type CashQueueData = { rows: CashRow[]; total: number; page: number; pages: number; pageSize: number };

/** รายการรอรับเงินสด 1 แถว — หน้าตาเดียวกับแถวตรวจสลิป แต่ไม่มีรูปสลิป */
function CashCard({ c }: { c: CashRow }) {
  const late = c.expires_at ? new Date(c.expires_at).getTime() < Date.now() : false;
  return (
    <article className={`group/row px-2.5 py-2 ${late ? "bg-amber-50/70" : ""}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 sm:flex-nowrap">
        <span className="flex h-12 w-9 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-slate-100 text-lg">
          💵
        </span>

        <div className="min-w-[13rem] flex-1 leading-tight sm:min-w-0">
          <div className="truncate text-sm">
            <b className="text-slate-900">{c.full_name}</b>{" "}
            <span className="text-xs text-slate-500">
              <span className="tnum">{c.applicant_code}</span> · {levelShort(c.level_name)} {c.dept_name}
            </span>
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
            <Link href={`/staff/orders/${c.order_no}`} className="tnum font-semibold text-blue-700 hover:underline">
              {c.order_no}
            </Link>
            <span className="tnum">สั่งเมื่อ {thaiDateTime(c.created_at)}</span>
            {c.phone && <span className="tnum">โทร {c.phone}</span>}
            {late && (
              <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                <IconAlert size={12} className="text-amber-600" />
                เลยกำหนดชำระแล้ว
              </span>
            )}
          </div>
        </div>

        <div className="tnum ml-auto shrink-0 text-right text-base font-bold text-blue-900">{baht(c.amount)} ฿</div>

        <div className="flex shrink-0 items-center gap-1.5">
          <form action={confirmCashAction}>
            <input type="hidden" name="orderId" value={c.order_id} />
            <button className="btn-ok btn-sm px-3" title="รับเงินสดและออกใบเสร็จ">
              <IconCheck size={16} />
              <span>รับเงินสด</span>
            </button>
          </form>
        </div>
      </div>
    </article>
  );
}

/** คิวรอรับเงินสด: ช่องค้นหา + รายการ + แบ่งหน้า (โครงเดียวกับคิวตรวจสลิป) */
export function CashQueue({
  data,
  q,
  basePath,
  keep = {},
  qKey = "q",
  pageKey = "page",
  maxH = "max-h-[60vh]",
}: {
  data: CashQueueData;
  q: string | null;
  basePath: string;
  keep?: Record<string, string>;
  qKey?: string;
  pageKey?: string;
  maxH?: string;
}) {
  const href = (page: number) => {
    const p = new URLSearchParams(keep);
    if (q) p.set(qKey, q);
    if (page > 1) p.set(pageKey, String(page));
    const s = p.toString();
    return s ? `${basePath}?${s}` : basePath;
  };

  return (
    <div className="space-y-3">
      <InstantSearch
        qKey={qKey}
        pageKey={pageKey}
        hotkey={false}
        label="ค้นหารายการเงินสด"
        placeholder="ค้นหา: ชื่อ / รหัสผู้สมัคร / เลขใบสั่งจอง"
      />

      {data.total === 0 ? (
        <Alert kind={q ? "info" : "ok"}>
          {q ? `ไม่พบรายการเงินสดที่ตรงกับ “${q}”` : "ไม่มีคนรอจ่ายเงินสด"}
        </Alert>
      ) : (
        <>
          <Pager page={data.page} pages={data.pages} total={data.total} pageSize={data.pageSize} href={href} unit="ราย" />
          <div className={`table-shell divide-y divide-slate-100 overflow-y-auto pb-1 [scrollbar-gutter:stable] ${maxH}`}>
            {data.rows.map((c) => (
              <CashCard key={c.order_id} c={c} />
            ))}
          </div>
          {data.pages > 1 && (
            <Pager page={data.page} pages={data.pages} total={data.total} pageSize={data.pageSize} href={href} unit="ราย" />
          )}
        </>
      )}
    </div>
  );
}
