import { query, baht, thaiDateTime } from "@/lib/db";
import { closeCashSessionAction } from "@/app/staff/actions";

export default async function AdminCash() {
  const sessions = await query<{
    cash_session_id: number; business_date: string; staff_name: string; status: string;
    expected_total: string; counted_total: string | null; diff_amount: string | null;
    receipt_count: number; cash_total: string;
  }>(`SELECT * FROM v_cash_daily ORDER BY business_date DESC, cash_session_id DESC LIMIT 60`);

  const recent = await query<{ order_no: string; full_name: string; amount: string; received_at: string; staff_name: string | null }>(
    `SELECT o.order_no, a.full_name, p.amount, p.received_at, s.full_name AS staff_name
       FROM payment p JOIN "order" o ON o.id=p.order_id JOIN applicant a ON a.id=o.applicant_id
       LEFT JOIN staff_user s ON s.id=p.received_by
      WHERE p.method='CASH' AND p.status='APPROVED'
      ORDER BY p.received_at DESC LIMIT 30`,
  );

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-blue-950">เงินสดรายวัน</h1>

      <div className="table-shell overflow-x-auto">
        <table className="w-full text-left text-base">
          <thead className="table-head">
            <tr>
              <th className="p-3.5">วันที่</th>
              <th className="p-3.5">เจ้าหน้าที่</th>
              <th className="p-3.5">สถานะ</th>
              <th className="p-3.5 text-right">จำนวนใบ</th>
              <th className="p-3.5 text-right">ยอดระบบ</th>
              <th className="p-3.5 text-right">ยอดนับจริง</th>
              <th className="p-3.5 text-right">ส่วนต่าง</th>
              <th className="p-3.5">ปิดยอด</th>
            </tr>
          </thead>
          <tbody>
            {sessions.map((s) => (
              <tr key={s.cash_session_id} className="table-row">
                <td className="tnum p-3.5">{new Date(s.business_date).toLocaleDateString("th-TH")}</td>
                <td className="p-3.5 font-semibold text-slate-900">{s.staff_name}</td>
                <td className="p-3.5">
                  {s.status === "OPEN" ? (
                    <span className="badge border-amber-300 bg-amber-50 text-amber-900">เปิดอยู่</span>
                  ) : (
                    <span className="badge border-slate-300 bg-slate-100 text-slate-700">ปิดแล้ว</span>
                  )}
                </td>
                <td className="tnum p-3.5 text-right">{s.receipt_count}</td>
                <td className="tnum p-3.5 text-right font-semibold">{baht(s.cash_total)}</td>
                <td className="tnum p-3.5 text-right">{s.counted_total ? baht(s.counted_total) : "-"}</td>
                <td className={`tnum p-3.5 text-right ${Number(s.diff_amount ?? 0) !== 0 ? "font-bold text-red-600" : ""}`}>
                  {s.diff_amount ? baht(s.diff_amount) : "-"}
                </td>
                <td className="p-3.5">
                  {s.status === "OPEN" && (
                    <form action={closeCashSessionAction} className="flex items-center gap-2">
                      <input type="hidden" name="sessionId" value={s.cash_session_id} />
                      <input name="counted" type="number" step="0.01" placeholder="ยอดนับจริง" className="input btn-sm tnum w-32" required />
                      <button className="btn-primary btn-sm">ปิดยอด</button>
                    </form>
                  )}
                </td>
              </tr>
            ))}
            {!sessions.length && (
              <tr><td className="p-6 text-center text-slate-500" colSpan={8}>ยังไม่มีการรับเงินสด</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-blue-950">รายการรับเงินสดล่าสุด</h2>
        <div className="table-shell overflow-x-auto">
          <table className="w-full text-left text-base">
            <thead className="table-head">
              <tr>
                <th className="p-3.5">เวลา</th>
                <th className="p-3.5">ใบสั่งจอง</th>
                <th className="p-3.5">ผู้ชำระ</th>
                <th className="p-3.5 text-right">จำนวนเงิน</th>
                <th className="p-3.5">รับโดย</th>
              </tr>
            </thead>
            <tbody>
              {recent.map((r, i) => (
                <tr key={i} className="table-row">
                  <td className="tnum p-3.5 text-slate-600">{thaiDateTime(r.received_at)}</td>
                  <td className="tnum p-3.5 font-mono text-sm font-semibold">{r.order_no}</td>
                  <td className="p-3.5 font-medium text-slate-900">{r.full_name}</td>
                  <td className="tnum p-3.5 text-right font-bold">{baht(r.amount)} ฿</td>
                  <td className="p-3.5 text-slate-700">{r.staff_name}</td>
                </tr>
              ))}
              {!recent.length && (
                <tr><td className="p-6 text-center text-slate-500" colSpan={5}>ยังไม่มีข้อมูล</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
