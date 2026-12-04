import Link from "next/link";
import { dashboard } from "@/lib/staff-data";
import { baht } from "@/lib/db";

/** การ์ดงานที่ต้องทำ — แสดงเฉพาะเมื่อมีงานค้าง */
function TodoCard({
  href, icon, label, count, unit, tone,
}: { href: string; icon: string; label: string; count: number; unit: string; tone: "red" | "amber" | "blue" | "green" }) {
  const tones = {
    red: "border-red-300 bg-red-50 hover:bg-red-100 text-red-900",
    amber: "border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900",
    blue: "border-blue-300 bg-blue-50 hover:bg-blue-100 text-blue-900",
    green: "border-green-300 bg-green-50 hover:bg-green-100 text-green-900",
  }[tone];
  return (
    <Link href={href} className={`flex items-center gap-4 rounded-2xl border-2 p-5 transition ${tones}`}>
      <span className="text-4xl">{icon}</span>
      <span className="flex-1">
        <span className="block text-lg font-semibold">{label}</span>
        <span className="block text-3xl font-bold">
          {count} <span className="text-lg font-semibold">{unit}</span>
        </span>
      </span>
      <span className="text-2xl">›</span>
    </Link>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="text-base text-slate-600">{label}</div>
      <div className="text-3xl font-bold text-slate-900">{value}</div>
      {sub && <div className="text-sm text-slate-500">{sub}</div>}
    </div>
  );
}

export default async function AdminDashboard() {
  const d = await dashboard();
  const cash = d.byMethod.find((m) => m.method === "CASH");
  const transfer = d.byMethod.find((m) => m.method === "TRANSFER");
  const pct = d.sum.applicants ? Math.round((d.sum.ordered_applicants / d.sum.applicants) * 100) : 0;

  const todos = [
    d.todo.slips > 0 && <TodoCard key="s" href="/admin/slips" icon="🧾" label="สลิปรอตรวจสอบ" count={d.todo.slips} unit="ใบ" tone="red" />,
    d.todo.cash_waiting > 0 && <TodoCard key="c" href="/admin/orders?status=PENDING_PAYMENT" icon="💵" label="รอมาจ่ายเงินสด" count={d.todo.cash_waiting} unit="ราย" tone="amber" />,
    d.todo.expiring > 0 && <TodoCard key="e" href="/admin/orders?status=PENDING_PAYMENT" icon="⏰" label="ใกล้หมดเวลาชำระ (24 ชม.)" count={d.todo.expiring} unit="ใบ" tone="amber" />,
    d.todo.ready_pickup > 0 && <TodoCard key="p" href="/admin/orders?status=PAID" icon="📦" label="ชำระแล้ว รอรับของ" count={d.todo.ready_pickup} unit="ใบ" tone="blue" />,
    d.todo.cash_open > 0 && <TodoCard key="o" href="/admin/cash" icon="🧮" label="รอบเงินสดที่ยังไม่ปิดยอด" count={d.todo.cash_open} unit="รอบ" tone="green" />,
  ].filter(Boolean);

  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <h1 className="text-2xl font-bold text-blue-900">งานที่ต้องทำตอนนี้</h1>
        {todos.length === 0 ? (
          <div className="rounded-2xl border-2 border-green-300 bg-green-50 p-6 text-center text-xl font-semibold text-green-800">
            ✅ ไม่มีงานค้าง ทุกอย่างเรียบร้อย
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{todos}</div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-blue-900">ตัวเลขรวม</h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Stat label="รายได้ที่รับแล้ว" value={`${baht(d.sum.revenue)} ฿`} sub={`${d.sum.paid_orders} ใบสั่งจอง · เงินสด ${baht(cash?.amount ?? 0)} · โอน ${baht(transfer?.amount ?? 0)}`} />
          <Stat label="ยอดค้างชำระ" value={`${baht(d.sum.pending_amount)} ฿`} sub={`รอชำระ ${d.sum.pending} · รอตรวจสลิป ${d.sum.slip_review}`} />
          <Stat label="สั่งจองแล้ว" value={`${d.sum.ordered_applicants} / ${d.sum.applicants} คน`} sub={`${pct}% ของผู้มีสิทธิ์`} />
          <Stat label="รับของแล้ว" value={`${d.sum.picked_up} ใบ`} sub={`ยกเลิก ${d.sum.cancelled} ใบ`} />
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-blue-900">ความคืบหน้าแต่ละแผนก</h2>
          <Link href="/admin/orders" className="btn-ghost btn-sm">ดูรายคนทุกแผนก</Link>
        </div>
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <table className="w-full text-left text-base">
            <thead className="bg-slate-100 text-slate-700">
              <tr>
                <th className="p-3">แผนกวิชา</th>
                <th className="p-3 w-64">ความคืบหน้า (ชำระแล้ว / ผู้มีสิทธิ์)</th>
                <th className="p-3 text-right">สั่งจอง</th>
                <th className="p-3 text-right">รายได้</th>
                <th className="p-3"></th>
              </tr>
            </thead>
            <tbody>
              {d.byDept.map((r) => {
                const p = r.applicants ? Math.round((r.paid / r.applicants) * 100) : 0;
                return (
                  <tr key={r.dept_code} className="border-t border-slate-200 hover:bg-slate-50">
                    <td className="p-3 font-semibold">
                      <span className="font-mono text-sm text-slate-500">{r.dept_code}</span> {r.dept_name}
                    </td>
                    <td className="p-3">
                      <div className="flex items-center gap-2">
                        <div className="h-3 flex-1 overflow-hidden rounded-full bg-slate-200">
                          <div className="h-full rounded-full bg-green-600" style={{ width: `${p}%` }} />
                        </div>
                        <span className="w-28 text-right text-sm text-slate-600">{r.paid}/{r.applicants} ({p}%)</span>
                      </div>
                    </td>
                    <td className="p-3 text-right">{r.orders}</td>
                    <td className="p-3 text-right font-semibold">{baht(r.revenue)}</td>
                    <td className="p-3">
                      <Link href={`/admin/orders?dept=${r.dept_code}`} className="btn-ghost btn-sm">ดูรายคน</Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <details className="rounded-2xl border border-slate-200 bg-white p-5">
        <summary className="cursor-pointer text-xl font-bold text-blue-900">รายงานละเอียด (กดเพื่อเปิด)</summary>

        <div className="mt-5 grid gap-6 lg:grid-cols-2">
          <div>
            <h3 className="mb-2 text-lg font-bold">สินค้าขายดี (ชำระแล้ว)</h3>
            <table className="w-full text-left text-base">
              <thead className="bg-slate-100"><tr><th className="p-2">สินค้า</th><th className="p-2 text-right">จำนวน</th><th className="p-2 text-right">ยอดเงิน</th></tr></thead>
              <tbody>
                {d.topProducts.map((p) => (
                  <tr key={p.product_name} className="border-t border-slate-200">
                    <td className="p-2">{p.product_name}</td><td className="p-2 text-right">{p.qty}</td><td className="p-2 text-right">{baht(p.amount)}</td>
                  </tr>
                ))}
                {!d.topProducts.length && <tr><td className="p-3 text-slate-500" colSpan={3}>ยังไม่มีข้อมูล</td></tr>}
              </tbody>
            </table>
          </div>

          <div>
            <h3 className="mb-2 text-lg font-bold">รายได้รายวัน (14 วันล่าสุด)</h3>
            <table className="w-full text-left text-base">
              <thead className="bg-slate-100"><tr><th className="p-2">วันที่</th><th className="p-2 text-right">ใบ</th><th className="p-2 text-right">ยอดเงิน</th></tr></thead>
              <tbody>
                {d.daily.map((r) => (
                  <tr key={r.d} className="border-t border-slate-200">
                    <td className="p-2">{new Date(r.d).toLocaleDateString("th-TH", { dateStyle: "medium" })}</td>
                    <td className="p-2 text-right">{r.cnt}</td><td className="p-2 text-right">{baht(r.amount)}</td>
                  </tr>
                ))}
                {!d.daily.length && <tr><td className="p-3 text-slate-500" colSpan={3}>ยังไม่มีข้อมูล</td></tr>}
              </tbody>
            </table>
          </div>
        </div>

        <h3 className="mb-2 mt-6 text-lg font-bold">ยอดสั่งแยกไซซ์ ต่อแผนก (ใช้สั่งผลิต)</h3>
        <div className="max-h-96 overflow-auto rounded-xl border border-slate-200">
          <table className="w-full text-left text-base">
            <thead className="sticky top-0 bg-slate-100">
              <tr><th className="p-2">แผนก</th><th className="p-2">สินค้า</th><th className="p-2">ไซซ์</th><th className="p-2 text-right">สั่งทั้งหมด</th><th className="p-2 text-right">ชำระแล้ว</th></tr>
            </thead>
            <tbody>
              {d.sizeReport.map((r, i) => (
                <tr key={i} className="border-t border-slate-200">
                  <td className="p-2">{r.dept_name}</td><td className="p-2">{r.product_name}</td>
                  <td className="p-2 font-semibold">{r.size_label}</td>
                  <td className="p-2 text-right">{r.qty_total}</td>
                  <td className="p-2 text-right font-semibold text-green-700">{r.qty_paid}</td>
                </tr>
              ))}
              {!d.sizeReport.length && <tr><td className="p-3 text-slate-500" colSpan={5}>ยังไม่มีการสั่งจอง</td></tr>}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
