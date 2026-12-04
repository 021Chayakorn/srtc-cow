import Link from "next/link";
import { applicantTable, departments } from "@/lib/staff-data";
import { baht } from "@/lib/db";
import { StatusBadge } from "@/components/ui";
import { expireOrdersAction } from "../actions";

const STATUS_TABS = [
  { v: "", label: "ทั้งหมด" },
  { v: "PENDING_PAYMENT", label: "รอชำระ" },
  { v: "SLIP_REVIEW", label: "รอตรวจสลิป" },
  { v: "PAID", label: "ชำระแล้ว" },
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

  const all = await applicantTable({ departmentId: dept?.id ?? null, q });
  const rows = !status
    ? all
    : status === "NONE"
      ? all.filter((r) => !r.status)
      : all.filter((r) => r.status === status);

  const paid = all.filter((r) => r.is_paid).length;
  const revenue = all.reduce((s, r) => s + (r.is_paid ? Number(r.total_amount ?? 0) : 0), 0);
  const qs = (extra: Record<string, string>) => {
    const p = new URLSearchParams();
    if (deptCode) p.set("dept", deptCode);
    if (q) p.set("q", q);
    if (status) p.set("status", status);
    for (const [k, v] of Object.entries(extra)) v ? p.set(k, v) : p.delete(k);
    return `?${p.toString()}`;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-blue-950">ใบสั่งจอง รายคน / รายแผนก</h1>
        <form action={expireOrdersAction}>
          <button className="btn-ghost btn-sm">ยกเลิกใบที่เลยกำหนดชำระ</button>
        </form>
      </div>

      {/* ค้นหา */}
      <form className="card flex flex-wrap items-end gap-4">
        {status && <input type="hidden" name="status" value={status} />}
        <div className="min-w-64 flex-1">
          <label className="label" htmlFor="dept">แผนกวิชา</label>
          <select id="dept" name="dept" defaultValue={dept?.code ?? ""} className="input">
            <option value="">— ทุกแผนก —</option>
            {depts.map((d) => (
              <option key={d.id} value={d.code}>{d.code} · {d.name_th}</option>
            ))}
          </select>
        </div>
        <div className="min-w-56 flex-1">
          <label className="label" htmlFor="q">ค้นหาชื่อ / รหัสผู้สมัคร</label>
          <input id="q" name="q" defaultValue={q ?? ""} className="input" placeholder="เช่น สมชาย หรือ 201017" />
        </div>
        <button className="btn-primary">ค้นหา</button>
        {(deptCode || q || status) && <Link href="/admin/orders" className="btn-ghost">ล้างตัวกรอง</Link>}
      </form>

      {/* แท็บสถานะ */}
      <div className="flex flex-wrap gap-2">
        {STATUS_TABS.map((t) => {
          const n = !t.v
            ? all.length
            : t.v === "NONE"
              ? all.filter((r) => !r.status).length
              : all.filter((r) => r.status === t.v).length;
          const active = status === t.v;
          return (
            <Link
              key={t.v || "all"}
              href={`/admin/orders${qs({ status: t.v })}`}
              className={`rounded-xl border-2 px-4 py-2 text-base font-bold transition ${
                active
                  ? "border-blue-700 bg-blue-700 text-white shadow-xs"
                  : "border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50/50"
              }`}
            >
              {t.label}{" "}
              <span className={`tnum ${active ? "text-blue-100" : "text-slate-500"}`}>({n})</span>
            </Link>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 rounded-2xl border border-blue-200 bg-blue-50/80 px-4 py-3 text-base text-blue-950">
        <span>แสดง <b className="tnum">{rows.length}</b> รายการ</span>
        <span>ชำระแล้ว <b className="tnum text-emerald-700">{paid}</b></span>
        <span>ยังไม่ชำระ <b className="tnum text-red-700">{all.length - paid}</b></span>
        <span>รายได้รวม <b className="tnum">{baht(revenue)}</b> บาท</span>
        <span className="text-sm text-slate-600">
          (<span className="font-bold text-red-600">*</span> หน้าชื่อ = ยังไม่ชำระเงิน)
        </span>
      </div>

      <div className="table-shell">
        <div className="max-h-[70vh] overflow-auto">
          <table className="w-full text-left text-base">
            <thead className="table-head sticky top-0 z-10">
              <tr>
                <th className="p-3.5">ชื่อ-นามสกุล</th>
                <th className="p-3.5">รหัสผู้สมัคร</th>
                <th className="p-3.5">แผนกวิชา</th>
                <th className="p-3.5">เลขที่ใบสั่งจอง</th>
                <th className="p-3.5">สถานะ</th>
                <th className="p-3.5 text-right">ยอดเงิน</th>
                <th className="p-3.5 text-right">จัดการ</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.applicant_id} className="table-row">
                  <td className="p-3.5 font-bold text-slate-900">
                    {!r.is_paid && (
                      <span className="mr-1.5 text-xl font-extrabold text-red-600" title="ยังไม่ชำระเงิน">
                        *
                      </span>
                    )}
                    {r.full_name}
                  </td>
                  <td className="tnum p-3.5 font-mono text-sm text-slate-700">{r.applicant_code}</td>
                  <td className="p-3.5 text-slate-700">{r.dept_name}</td>
                  <td className="tnum p-3.5 font-mono text-sm text-slate-700">{r.order_no ?? "-"}</td>
                  <td className="p-3.5">
                    {r.status ? (
                      <StatusBadge status={r.status} />
                    ) : (
                      <span className="text-slate-400">ยังไม่สั่งจอง</span>
                    )}
                  </td>
                  <td className="tnum p-3.5 text-right font-semibold text-slate-900">
                    {r.total_amount ? baht(r.total_amount) : "-"}
                  </td>
                  <td className="p-3.5 text-right">
                    {r.is_paid && r.order_no ? (
                      <Link href={`/admin/orders/${r.order_no}`} className="btn-ghost btn-sm">ดูรายการที่สั่ง</Link>
                    ) : r.order_no ? (
                      <Link href={`/admin/orders/${r.order_no}`} className="btn-primary btn-sm">จัดการ</Link>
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
    </div>
  );
}
