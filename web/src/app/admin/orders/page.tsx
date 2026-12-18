import Link from "next/link";
import { applicantPage, departments, outstandingItems } from "@/lib/staff-data";
import { baht } from "@/lib/db";
import { StatusBadge } from "@/components/ui";
import { Pager } from "@/components/pager";
import { InstantSearch } from "@/components/instant-search";
import { deptOptions, levelShort } from "@/lib/level";
import { expireOrdersAction } from "../actions";

const STATUS_TABS = [
  { v: "", label: "ทั้งหมด" },
  { v: "PENDING_PAYMENT", label: "รอชำระ" },
  { v: "SLIP_REVIEW", label: "รอตรวจสลิป" },
  { v: "PAID", label: "ชำระแล้ว รอรับของ" },
  { v: "PARTIAL", label: "จ่ายของไม่ครบ" },
  { v: "PICKED_UP", label: "รับของแล้ว" },
  { v: "NONE", label: "ยังไม่สั่งจอง" },
];

export default async function AdminOrders({ searchParams }: PageProps<"/admin/orders">) {
  const sp = await searchParams;
  const depts = await departments();
  const deptCode = typeof sp.dept === "string" ? sp.dept : "";
  const dept = depts.find((d) => d.code === deptCode || String(d.id) === deptCode);
  const q = typeof sp.q === "string" && sp.q.trim() ? sp.q.trim() : null;
  const status = typeof sp.status === "string" ? sp.status : "";

  const pageNo = Number(sp.page) || 1;
  const data = await applicantPage({
    departmentId: dept?.id ?? null,
    q,
    status: STATUS_TABS.some((t) => t.v === status) ? status || null : null,
    page: pageNo,
  });
  const rows = data.rows;
  const owed =
    status === "PARTIAL" || status === "PAID"
      ? await outstandingItems({ partialOnly: status === "PARTIAL", departmentId: dept?.id ?? null })
      : [];
  const qs = (extra: Record<string, string>) => {
    const p = new URLSearchParams();
    if (deptCode) p.set("dept", deptCode);
    if (q) p.set("q", q);
    if (status) p.set("status", status);
    for (const [k, v] of Object.entries(extra)) v ? p.set(k, v) : p.delete(k);
    const str = p.toString();
    return str ? `?${str}` : "";
  };
  const pageHref = (n: number) => `/admin/orders${qs({ page: n > 1 ? String(n) : "" })}`;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-blue-950">ใบสั่งจอง รายคน / รายแผนก</h1>
        <div className="flex flex-wrap gap-2">
          <Link href={`/admin/orders/receipts${qs({ page: "", status: "" })}`} className="btn-ghost btn-sm">
            พิมพ์ใบเสร็จยกแผนก
          </Link>
          <Link href={`/admin/orders/print${qs({ page: "" })}`} className="btn-ghost btn-sm">
            พิมพ์รายชื่อยกแผนก
          </Link>
          <form action={expireOrdersAction}>
            <button className="btn-ghost btn-sm">ยกเลิกใบที่เลยกำหนดชำระ</button>
          </form>
        </div>
      </div>

      <InstantSearch depts={deptOptions(depts, "code")} />

      {/* แท็บสถานะ */}
      <div className="flex flex-wrap gap-2">
        {STATUS_TABS.map((t) => {
          const n = data.counts[t.v] ?? 0;
          const active = status === t.v;
          return (
            <Link
              key={t.v || "all"}
              href={`/admin/orders${qs({ status: t.v })}`}
              className={`rounded-xl border-2 px-3 py-1.5 text-sm font-bold transition sm:text-base ${
                active
                  ? "border-blue-700 bg-blue-700 text-white shadow-xs"
                  : "border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50/50"
              }`}
            >
              {t.label}{" "}
              <span className={`tnum ${active ? "text-blue-100" : "text-slate-500"}`}>({n.toLocaleString()})</span>
            </Link>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 rounded-2xl border border-blue-200 bg-blue-50/80 px-4 py-2.5 text-sm text-blue-950 sm:text-base">
        <span>ทั้งหมด <b className="tnum">{data.counts[""].toLocaleString()}</b> คน</span>
        <span>ชำระแล้ว <b className="tnum text-emerald-700">{data.paid.toLocaleString()}</b></span>
        <span>ยังไม่ชำระ <b className="tnum text-red-700">{(data.counts[""] - data.paid).toLocaleString()}</b></span>
        <span>รายได้รวม <b className="tnum">{baht(data.revenue)}</b> บาท</span>
        <span className="text-xs text-slate-600 sm:text-sm">
          (<span className="font-bold text-red-600">*</span> หน้าชื่อ = ยังไม่ชำระเงิน)
        </span>
      </div>

      {(status === "PARTIAL" || status === "PAID") && (
        <section className="card space-y-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900">
              {status === "PARTIAL" ? "ของที่ยังค้างจ่าย (ใบที่จ่ายไปบางส่วนแล้ว)" : "ของที่ต้องเตรียมจ่าย (ใบที่ชำระแล้วทั้งหมด)"}
              {dept && <span className="font-normal text-slate-500"> · {dept.name_th}</span>}
            </h2>
            {owed.length > 0 && (
              <Link
                href={`/admin/orders/prepare${qs({ page: "" })}`}
                className="btn-ghost btn-sm"
              >
                พิมพ์ใบเตรียมของ
              </Link>
            )}
          </div>

          {owed.length === 0 ? (
            <p className="text-sm text-slate-500">ไม่มีของค้างจ่าย</p>
          ) : (
            <div className="max-h-72 overflow-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-sm">
                <thead className="table-head sticky top-0 z-10">
                  <tr>
                    <th className="px-3 py-2">รายการ</th>
                    <th className="px-3 py-2">ไซซ์ / เบอร์</th>
                    <th className="px-3 py-2 text-right">จำนวนที่ต้องเตรียม</th>
                    <th className="px-3 py-2 text-right">จำนวนคน</th>
                  </tr>
                </thead>
                <tbody>
                  {owed.map((x) => (
                    <tr key={`${x.product_name}|${x.size_label}`} className="table-row">
                      <td className="px-3 py-1.5">{x.product_name}</td>
                      <td className="px-3 py-1.5 font-semibold">{x.size_label ?? "—"}</td>
                      <td className="tnum px-3 py-1.5 text-right font-bold text-amber-800">{x.qty}</td>
                      <td className="tnum px-3 py-1.5 text-right text-slate-600">{x.orders}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-slate-300 font-bold">
                    <td className="px-3 py-2" colSpan={2}>รวมทุกรายการ</td>
                    <td className="tnum px-3 py-2 text-right">{owed.reduce((n, x) => n + x.qty, 0)}</td>
                    <td className="px-3 py-2"></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </section>
      )}

      <Pager page={data.page} pages={data.pages} total={data.total} pageSize={data.pageSize} href={pageHref} unit="คน" />

      <div className="table-shell">
        <div className="max-h-[62vh] overflow-auto">
          <table className="w-full text-left text-sm">
            <thead className="table-head sticky top-0 z-10">
              <tr>
                <th className="px-3 py-2">ชื่อ-นามสกุล</th>
                <th className="hidden px-3 py-2 sm:table-cell">รหัสผู้สมัคร</th>
                <th className="hidden px-3 py-2 lg:table-cell">แผนกวิชา</th>
                <th className="hidden px-3 py-2 md:table-cell">เลขที่ใบสั่งจอง</th>
                <th className="px-3 py-2">สถานะ</th>
                <th className="hidden px-3 py-2 text-right sm:table-cell">ยอดเงิน</th>
                <th className="w-0 px-3 py-2 text-right">จัดการ</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.applicant_id} className="table-row">
                  <td className="px-3 py-2">
                    <div className="font-bold text-slate-900">
                      {!r.is_paid && (
                        <span className="mr-1 font-extrabold text-red-600" title="ยังไม่ชำระเงิน">
                          *
                        </span>
                      )}
                      {r.full_name}
                    </div>
                    <div className="tnum text-xs text-slate-500 lg:hidden">
                      <span className="sm:hidden">{r.applicant_code} · </span>
                      {levelShort(r.level_name)} {r.dept_name}
                      {r.order_no && <span className="md:hidden"> · {r.order_no}</span>}
                      {r.total_amount && <span className="sm:hidden"> · {baht(r.total_amount)} ฿</span>}
                    </div>
                  </td>
                  <td className="tnum hidden px-3 py-2 font-mono text-sm text-slate-700 sm:table-cell">{r.applicant_code}</td>
                  <td className="hidden px-3 py-2 text-slate-700 lg:table-cell">{levelShort(r.level_name)} {r.dept_name}</td>
                  <td className="tnum hidden px-3 py-2 font-mono text-sm text-slate-700 md:table-cell">{r.order_no ?? "-"}</td>
                  <td className="px-3 py-2">
                    {r.status ? (
                      <StatusBadge status={r.status} />
                    ) : (
                      <span className="text-xs whitespace-nowrap text-slate-400">ยังไม่สั่งจอง</span>
                    )}
                  </td>
                  <td className="tnum hidden px-3 py-2 text-right font-semibold text-slate-900 sm:table-cell">
                    {r.total_amount ? baht(r.total_amount) : "-"}
                  </td>
                  <td className="px-3 py-2 text-right">
                    {r.is_paid && r.order_no ? (
                      <Link href={`/admin/orders/${r.order_no}`} className="btn-ghost btn-sm whitespace-nowrap">ดูรายการ</Link>
                    ) : r.order_no ? (
                      <Link href={`/admin/orders/${r.order_no}`} className="btn-primary btn-sm whitespace-nowrap">จัดการ</Link>
                    ) : null}
                  </td>
                </tr>
              ))}
              {!rows.length && (
                <tr><td className="p-8 text-center text-slate-500" colSpan={7}>ไม่พบข้อมูลตามตัวกรองนี้</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      <Pager page={data.page} pages={data.pages} total={data.total} pageSize={data.pageSize} href={pageHref} unit="คน" />
    </div>
  );
}
