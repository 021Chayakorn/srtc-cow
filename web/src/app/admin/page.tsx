import Link from "next/link";
import type { ReactNode } from "react";
import { dashboard } from "@/lib/staff-data";
import { baht } from "@/lib/db";
import {
  IconBanknote,
  IconCalculator,
  IconCheckCircle,
  IconChevronRight,
  IconClock,
  IconPackage,
  IconReceipt,
} from "@/components/icons";

function TodoCard({
  href, icon, label, count, unit, tone,
}: { href: string; icon: ReactNode; label: string; count: number; unit: string; tone: "red" | "amber" | "blue" | "green" }) {
  const tones = {
    red: "border-red-200 bg-red-50/70 hover:bg-red-50 text-red-900",
    amber: "border-amber-200 bg-amber-50/70 hover:bg-amber-50 text-amber-900",
    blue: "border-blue-200 bg-blue-50/70 hover:bg-blue-50 text-blue-900",
    green: "border-emerald-200 bg-emerald-50/70 hover:bg-emerald-50 text-emerald-900",
  }[tone];
  return (
    <Link href={href} className={`flex items-center gap-3.5 rounded-xl border p-4 transition ${tones}`}>
      <span className="shrink-0">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{label}</span>
        <span className="tnum block text-2xl font-bold">
          {count} <span className="text-sm font-semibold opacity-80">{unit}</span>
        </span>
      </span>
      <IconChevronRight size={20} className="opacity-60" />
    </Link>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="card p-4">
      <div className="text-sm text-slate-500">{label}</div>
      <div className="tnum mt-1 text-2xl font-bold text-slate-900">{value}</div>
      {sub && <div className="mt-1 text-xs leading-snug text-slate-500 sm:text-sm">{sub}</div>}
    </div>
  );
}

export default async function AdminDashboard() {
  const d = await dashboard();
  const cash = d.byMethod.find((m) => m.method === "CASH");
  const transfer = d.byMethod.find((m) => m.method === "TRANSFER");
  const pct = d.sum.applicants ? Math.round((d.sum.ordered_applicants / d.sum.applicants) * 100) : 0;

  const todos = [
    d.todo.slips > 0 && <TodoCard key="s" href="/admin/slips" icon={<IconReceipt size={24} />} label="สลิปรอตรวจสอบ" count={d.todo.slips} unit="ใบ" tone="red" />,
    d.todo.cash_waiting > 0 && <TodoCard key="c" href="/admin/orders?status=PENDING_PAYMENT" icon={<IconBanknote size={24} />} label="รอมาจ่ายเงินสด" count={d.todo.cash_waiting} unit="ราย" tone="amber" />,
    d.todo.expiring > 0 && <TodoCard key="e" href="/admin/orders?status=PENDING_PAYMENT" icon={<IconClock size={24} />} label="ใกล้หมดเวลาชำระ (24 ชม.)" count={d.todo.expiring} unit="ใบ" tone="amber" />,
    d.todo.ready_pickup > 0 && <TodoCard key="p" href="/admin/orders?status=PAID" icon={<IconPackage size={24} />} label="ชำระแล้ว รอรับของ" count={d.todo.ready_pickup} unit="ใบ" tone="blue" />,
    d.todo.cash_open > 0 && <TodoCard key="o" href="/admin/cash" icon={<IconCalculator size={24} />} label="รอบเงินสดที่ยังไม่ปิดยอด" count={d.todo.cash_open} unit="รอบ" tone="green" />,
  ].filter(Boolean);

  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">งานที่ต้องทำตอนนี้</h1>
        {todos.length === 0 ? (
          <div className="flex items-center justify-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-base font-semibold text-emerald-900">
            <IconCheckCircle size={22} className="text-emerald-700" />
            <span>ไม่มีงานค้าง ทุกอย่างเรียบร้อย</span>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{todos}</div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold text-slate-900">ภาพรวมทั้งระบบ</h2>
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <Stat
            label="รายได้ที่รับแล้ว"
            value={`${baht(d.sum.revenue)} ฿`}
            sub={`${d.sum.paid_orders} ใบ · สด ${baht(cash?.amount ?? 0)} · โอน ${baht(transfer?.amount ?? 0)}`}
          />
          <Stat
            label="ยอดค้างชำระ"
            value={`${baht(d.sum.pending_amount)} ฿`}
            sub={`รอชำระ ${d.sum.pending} · ตรวจสลิป ${d.sum.slip_review}`}
          />
          <Stat
            label="สั่งจองแล้ว"
            value={`${d.sum.ordered_applicants} / ${d.sum.applicants}`}
            sub={`${pct}% ของผู้มีสิทธิ์`}
          />
          <Stat
            label="รับของแล้ว"
            value={`${d.sum.picked_up} ใบ`}
            sub={`ยกเลิก ${d.sum.cancelled} ใบ`}
          />
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-slate-900">ความคืบหน้าแต่ละแผนก</h2>
          <Link href="/admin/orders" className="btn-ghost btn-sm">ดูรายคนทุกแผนก</Link>
        </div>
        <div className="table-shell overflow-x-auto">
          <table className="w-full text-left text-sm sm:text-base">
            <thead className="table-head">
              <tr>
                <th className="p-3">แผนกวิชา</th>
                <th className="w-60 p-3">ความคืบหน้า</th>
                <th className="p-3 text-right">สั่งจอง</th>
                <th className="p-3 text-right">รายได้</th>
                <th className="p-3"></th>
              </tr>
            </thead>
            <tbody>
              {d.byDept.map((r) => {
                const p = r.applicants ? Math.round((r.paid / r.applicants) * 100) : 0;
                return (
                  <tr key={r.dept_code} className="table-row">
                    <td className="p-3 font-semibold text-slate-900">
                      <span className="tnum mr-1.5 font-mono text-xs text-slate-500">{r.dept_code}</span>
                      {r.dept_name}
                    </td>
                    <td className="p-3">
                      <div className="flex items-center gap-2.5">
                        <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-200">
                          <div className="h-full rounded-full bg-emerald-600" style={{ width: `${p}%` }} />
                        </div>
                        <span className="tnum w-24 text-right text-xs font-medium text-slate-600 sm:text-sm">
                          {r.paid}/{r.applicants} ({p}%)
                        </span>
                      </div>
                    </td>
                    <td className="tnum p-3 text-right">{r.orders}</td>
                    <td className="tnum p-3 text-right font-semibold text-slate-900">{baht(r.revenue)}</td>
                    <td className="p-3 text-right">
                      <Link href={`/admin/orders?dept=${r.dept_code}`} className="btn-ghost btn-sm">ดูรายคน</Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <details className="card">
        <summary className="cursor-pointer text-lg font-bold text-slate-900 hover:text-blue-700">
          รายงานละเอียด (สินค้าขายดี / รายได้รายวัน / ยอดแยกไซซ์)
        </summary>

        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          <div>
            <h3 className="mb-2 text-base font-bold text-slate-900">สินค้าขายดี (ชำระแล้ว)</h3>
            <div className="table-shell overflow-x-auto">
              <table className="w-full text-left text-sm sm:text-base">
                <thead className="table-head">
                  <tr>
                    <th className="p-2.5">สินค้า</th>
                    <th className="p-2.5 text-right">จำนวน</th>
                    <th className="p-2.5 text-right">ยอดเงิน</th>
                  </tr>
                </thead>
                <tbody>
                  {d.topProducts.map((p) => (
                    <tr key={p.product_name} className="table-row">
                      <td className="p-2.5">{p.product_name}</td>
                      <td className="tnum p-2.5 text-right">{p.qty}</td>
                      <td className="tnum p-2.5 text-right font-medium">{baht(p.amount)}</td>
                    </tr>
                  ))}
                  {!d.topProducts.length && (
                    <tr><td className="p-4 text-center text-slate-500" colSpan={3}>ยังไม่มีข้อมูล</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <h3 className="mb-2 text-base font-bold text-slate-900">รายได้รายวัน (14 วันล่าสุด)</h3>
            <div className="table-shell overflow-x-auto">
              <table className="w-full text-left text-sm sm:text-base">
                <thead className="table-head">
                  <tr>
                    <th className="p-2.5">วันที่</th>
                    <th className="p-2.5 text-right">ใบ</th>
                    <th className="p-2.5 text-right">ยอดเงิน</th>
                  </tr>
                </thead>
                <tbody>
                  {d.daily.map((r) => (
                    <tr key={r.d} className="table-row">
                      <td className="p-2.5">{new Date(r.d).toLocaleDateString("th-TH", { dateStyle: "medium" })}</td>
                      <td className="tnum p-2.5 text-right">{r.cnt}</td>
                      <td className="tnum p-2.5 text-right font-medium">{baht(r.amount)}</td>
                    </tr>
                  ))}
                  {!d.daily.length && (
                    <tr><td className="p-4 text-center text-slate-500" colSpan={3}>ยังไม่มีข้อมูล</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <h3 className="mb-2 mt-6 text-base font-bold text-slate-900">ยอดสั่งแยกไซซ์ ต่อแผนก</h3>
        <div className="table-shell max-h-96 overflow-auto">
          <table className="w-full text-left text-sm sm:text-base">
            <thead className="table-head sticky top-0">
              <tr>
                <th className="p-2.5">แผนก</th>
                <th className="p-2.5">สินค้า</th>
                <th className="p-2.5">ไซซ์</th>
                <th className="p-2.5 text-right">สั่งทั้งหมด</th>
                <th className="p-2.5 text-right">ชำระแล้ว</th>
              </tr>
            </thead>
            <tbody>
              {d.sizeReport.map((r, i) => (
                <tr key={i} className="table-row">
                  <td className="p-2.5">{r.dept_name}</td>
                  <td className="p-2.5">{r.product_name}</td>
                  <td className="p-2.5 font-semibold">{r.size_label}</td>
                  <td className="tnum p-2.5 text-right">{r.qty_total}</td>
                  <td className="tnum p-2.5 text-right font-semibold text-emerald-700">{r.qty_paid}</td>
                </tr>
              ))}
              {!d.sizeReport.length && (
                <tr><td className="p-4 text-center text-slate-500" colSpan={5}>ยังไม่มีการสั่งจอง</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
