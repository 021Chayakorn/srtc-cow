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
import { BarRows, ColumnChart, Legend, ProgressRows, StackedBar } from "@/components/charts";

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

const STATUS_LEGEND = [
  { label: "รับของแล้ว", className: "bg-emerald-800" },
  { label: "ชำระแล้ว", className: "bg-emerald-500" },
  { label: "รอตรวจสลิป", className: "bg-blue-500" },
  { label: "รอชำระ", className: "bg-amber-400" },
  { label: "ยังไม่สั่งจอง", className: "bg-slate-200" },
];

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
        <div className="card space-y-2 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-semibold text-slate-700">สถานะนักเรียนทั้งหมด</span>
            <Legend items={STATUS_LEGEND} />
          </div>
          <StackedBar
            height="h-5"
            segments={[
              { label: "รับของแล้ว", value: d.sum.picked_up, className: "bg-emerald-800" },
              { label: "ชำระแล้ว", value: d.sum.paid_orders - d.sum.picked_up, className: "bg-emerald-500" },
              { label: "รอตรวจสลิป", value: d.sum.slip_review, className: "bg-blue-500" },
              { label: "รอชำระ", value: d.sum.pending, className: "bg-amber-400" },
              { label: "ยังไม่สั่งจอง", value: Math.max(0, d.sum.applicants - d.sum.ordered_applicants), className: "bg-slate-200" },
            ]}
          />
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-slate-900">ความคืบหน้าแต่ละแผนก</h2>
          <Link href="/admin/orders" className="btn-ghost btn-sm">ดูรายคนทุกแผนก</Link>
        </div>
        <div className="card space-y-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Legend items={[
              { label: "ชำระแล้ว", className: "bg-emerald-500" },
              { label: "สั่งแล้ว รอชำระ/ตรวจสลิป", className: "bg-amber-400" },
              { label: "ยังไม่ชำระ", className: "border border-slate-300 bg-slate-50" },
            ]} />
            <span className="text-xs text-slate-500">กดแผนกเพื่อดูรายคน</span>
          </div>
          <div className="-mx-1 max-h-[55vh] overflow-y-auto px-1 lg:max-h-none lg:overflow-visible">
          <ProgressRows
            columns={2}
            rows={d.byDept.map((r) => ({
              key: r.dept_code ?? r.dept_name ?? "-",
              sub: r.dept_code ?? undefined,
              label: r.dept_name ?? "ไม่ระบุแผนก",
              done: r.paid,
              pending: Math.max(0, r.orders - r.paid),
              total: r.applicants,
              href: r.dept_code ? `/admin/orders?dept=${r.dept_code}` : undefined,
            }))}
          />
          </div>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="card space-y-2 p-4">
          <h2 className="text-base font-bold text-slate-900">รายได้รายวัน (14 วันล่าสุด)</h2>
          <ColumnChart
            data={[...d.daily].reverse().map((r) => ({
              label: new Date(r.d).toLocaleDateString("th-TH", { day: "numeric", month: "short" }),
              value: Number(r.amount),
              title: `${new Date(r.d).toLocaleDateString("th-TH", { dateStyle: "medium" })}: ${baht(r.amount)} บาท (${r.cnt} ใบ)`,
            }))}
            valueLabel={(v) => baht(v)}
          />
        </div>
        <div className="card space-y-2 p-4">
          <h2 className="text-base font-bold text-slate-900">สินค้าขายดี (ชำระแล้ว)</h2>
          {d.topProducts.length ? (
            <BarRows
              rows={d.topProducts.map((p) => ({
                key: p.product_name,
                label: p.product_name,
                total: Number(p.amount),
                right: `${baht(p.amount)}`,
                segments: [{ label: `${p.qty} ชิ้น`, value: Number(p.amount), className: "bg-blue-600" }],
              }))}
            />
          ) : (
            <p className="py-8 text-center text-sm text-slate-500">ยังไม่มีข้อมูล</p>
          )}
        </div>
      </section>

      <details className="card">
        <summary className="cursor-pointer text-base font-bold text-slate-900 hover:text-blue-700">
          ยอดสั่งแยกไซซ์ ต่อแผนก (ตาราง)
        </summary>
        <div className="table-shell mt-3 max-h-96 overflow-auto">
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
