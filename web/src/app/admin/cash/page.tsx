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
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-blue-900">เงินสดรายวัน</h1>

      <div className="card overflow-x-auto p-0">
        <table className="w-full text-left text-base">
          <thead className="bg-slate-100">
            <tr>
              <th className="p-3">วันที่</th><th className="p-3">เจ้าหน้าที่</th><th className="p-3">สถานะ</th>
              <th className="p-3 text-right">จำนวนใบ</th><th className="p-3 text-right">ยอดระบบ</th>
              <th className="p-3 text-right">ยอดนับจริง</th><th className="p-3 text-right">ส่วนต่าง</th><th className="p-3">ปิดยอด</th>
            </tr>
          </thead>
          <tbody>
            {sessions.map((s) => (
              <tr key={s.cash_session_id} className="border-t border-slate-200">
                <td className="p-3">{new Date(s.business_date).toLocaleDateString("th-TH")}</td>
                <td className="p-3">{s.staff_name}</td>
                <td className="p-3">{s.status === "OPEN" ? "เปิดอยู่" : "ปิดแล้ว"}</td>
                <td className="p-3 text-right">{s.receipt_count}</td>
                <td className="p-3 text-right">{baht(s.cash_total)}</td>
                <td className="p-3 text-right">{s.counted_total ? baht(s.counted_total) : "-"}</td>
                <td className={`p-3 text-right ${Number(s.diff_amount ?? 0) !== 0 ? "font-bold text-red-600" : ""}`}>
                  {s.diff_amount ? baht(s.diff_amount) : "-"}
                </td>
                <td className="p-3">
                  {s.status === "OPEN" && (
                    <form action={closeCashSessionAction} className="flex items-center gap-2">
                      <input type="hidden" name="sessionId" value={s.cash_session_id} />
                      <input name="counted" type="number" step="0.01" placeholder="ยอดนับจริง" className="input btn-sm w-32" required />
                      <button className="btn-primary btn-sm">ปิดยอด</button>
                    </form>
                  )}
                </td>
              </tr>
            ))}
            {!sessions.length && <tr><td className="p-4 text-slate-500" colSpan={8}>ยังไม่มีการรับเงินสด</td></tr>}
          </tbody>
        </table>
      </div>

      <h2 className="text-xl font-bold text-blue-900">รายการรับเงินสดล่าสุด</h2>
      <div className="card overflow-x-auto p-0">
        <table className="w-full text-left text-base">
          <thead className="bg-slate-100">
            <tr><th className="p-3">เวลา</th><th className="p-3">ใบสั่งจอง</th><th className="p-3">ผู้ชำระ</th><th className="p-3 text-right">จำนวนเงิน</th><th className="p-3">รับโดย</th></tr>
          </thead>
          <tbody>
            {recent.map((r, i) => (
              <tr key={i} className="border-t border-slate-200">
                <td className="p-3">{thaiDateTime(r.received_at)}</td>
                <td className="p-3 font-mono text-sm">{r.order_no}</td>
                <td className="p-3">{r.full_name}</td>
                <td className="p-3 text-right">{baht(r.amount)}</td>
                <td className="p-3">{r.staff_name}</td>
              </tr>
            ))}
            {!recent.length && <tr><td className="p-4 text-slate-500" colSpan={5}>ยังไม่มีข้อมูล</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
