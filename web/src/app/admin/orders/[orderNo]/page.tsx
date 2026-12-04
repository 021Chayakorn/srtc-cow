import Link from "next/link";
import { notFound } from "next/navigation";
import { orderByNo, orderItems } from "@/lib/orders";
import { query, baht, thaiDateTime } from "@/lib/db";
import { StatusBadge, Alert } from "@/components/ui";
import { confirmCashAction, markPickedUpAction } from "@/app/staff/actions";
import { adminCancelOrderAction, extendOrderAction } from "../../actions";

export default async function AdminOrderDetail({ params }: PageProps<"/admin/orders/[orderNo]">) {
  const { orderNo } = await params;
  const o = await orderByNo(orderNo);
  if (!o) notFound();
  const items = await orderItems(o.id);
  const history = await query<{ from_status: string | null; to_status: string; created_at: string; reason: string | null }>(
    `SELECT from_status::text, to_status::text, created_at, reason FROM order_status_history
      WHERE order_id=$1 ORDER BY created_at`,
    [o.id],
  );
  const payments = await query<{
    id: number; method: string; status: string; amount: string; created_at: string;
    slip_file_id: string | null; staff_name: string | null; reject_reason: string | null;
  }>(
    `SELECT p.id, p.method::text, p.status::text, p.amount, p.created_at, p.slip_file_id::text,
            s.full_name AS staff_name, p.reject_reason
       FROM payment p LEFT JOIN staff_user s ON s.id = COALESCE(p.reviewed_by, p.received_by)
      WHERE p.order_id=$1 ORDER BY p.created_at`,
    [o.id],
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-blue-900">ใบสั่งจอง {o.order_no}</h1>
        <div className="flex items-center gap-3">
          <StatusBadge status={o.status} />
          <Link href="/admin/orders" className="btn-ghost btn-sm">กลับตาราง</Link>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="card lg:col-span-2 space-y-4">
          <div>
            <div className="text-xl font-bold">{o.full_name}</div>
            <div className="text-base text-slate-600">
              รหัส {o.applicant_code} · {o.level_name} {o.dept_name} · โทร {o.phone ?? "-"}
            </div>
          </div>

          <table className="w-full text-left text-base">
            <thead className="bg-slate-100">
              <tr><th className="p-2">รายการ</th><th className="p-2">ไซซ์</th><th className="p-2 text-right">จำนวน</th><th className="p-2 text-right">ราคา</th><th className="p-2 text-right">รวม</th></tr>
            </thead>
            <tbody>
              {items.map((i) => (
                <tr key={i.id} className="border-t border-slate-200">
                  <td className="p-2">{i.product_name}</td>
                  <td className="p-2">{i.size_label ?? "-"}</td>
                  <td className="p-2 text-right">{i.qty}</td>
                  <td className="p-2 text-right">{baht(i.unit_price)}</td>
                  <td className="p-2 text-right">{baht(i.line_total)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-800 text-lg font-bold">
                <td className="p-2" colSpan={4}>รวมทั้งสิ้น</td>
                <td className="p-2 text-right">{baht(o.total_amount)}</td>
              </tr>
            </tfoot>
          </table>
        </div>

        <div className="space-y-4">
          <div className="card space-y-3">
            <h2 className="text-lg font-bold">การดำเนินการ</h2>

            {["PENDING_PAYMENT", "SLIP_REVIEW"].includes(o.status) && (
              <form action={confirmCashAction}>
                <input type="hidden" name="orderId" value={o.id} />
                <button className="btn-ok w-full">ยืนยันรับเงินสด {baht(o.total_amount)} ฿</button>
              </form>
            )}

            {o.status === "PAID" && (
              <form action={markPickedUpAction}>
                <input type="hidden" name="orderId" value={o.id} />
                <button className="btn-primary w-full">บันทึกว่ารับของแล้ว</button>
              </form>
            )}

            {o.receipt_no && (
              <Link href={`/o/${o.order_no}/receipt`} className="btn-ghost w-full">ดู / พิมพ์ใบเสร็จ {o.receipt_no}</Link>
            )}

            <form action={extendOrderAction} className="flex items-center gap-2">
              <input type="hidden" name="orderId" value={o.id} />
              <input name="days" type="number" min={1} max={30} defaultValue={2} className="input btn-sm w-24" />
              <button className="btn-ghost btn-sm flex-1">ต่อเวลาชำระ (วัน)</button>
            </form>

            {o.status !== "CANCELLED" && o.status !== "PICKED_UP" && (
              <form action={adminCancelOrderAction} className="space-y-2">
                <input type="hidden" name="orderId" value={o.id} />
                <input name="reason" placeholder="เหตุผลการยกเลิก" className="input btn-sm w-full" />
                <button className="btn-danger btn-sm w-full">ยกเลิกใบสั่งจอง</button>
              </form>
            )}
          </div>

          <div className="card space-y-2">
            <h2 className="text-lg font-bold">การชำระเงิน</h2>
            {payments.length === 0 && <p className="text-slate-500">ยังไม่มีรายการชำระ</p>}
            {payments.map((p) => (
              <div key={p.id} className="rounded-lg border border-slate-200 p-2 text-base">
                <div className="flex justify-between">
                  <span>{p.method === "CASH" ? "เงินสด" : "โอนเงิน"}</span>
                  <span className="font-semibold">{baht(p.amount)}</span>
                </div>
                <div className="text-sm text-slate-500">
                  {p.status} · {thaiDateTime(p.created_at)} {p.staff_name ? `· โดย ${p.staff_name}` : ""}
                </div>
                {p.reject_reason && <div className="text-sm text-red-700">เหตุผล: {p.reject_reason}</div>}
                {p.slip_file_id && (
                  <a href={`/api/file/${p.slip_file_id}`} target="_blank" rel="noreferrer" className="text-sm text-blue-700 underline">
                    ดูสลิป
                  </a>
                )}
              </div>
            ))}
          </div>

          <div className="card space-y-1">
            <h2 className="text-lg font-bold">ประวัติสถานะ</h2>
            {history.map((h, i) => (
              <div key={i} className="text-base text-slate-700">
                {thaiDateTime(h.created_at)} · {h.from_status ?? "เริ่มต้น"} → <b>{h.to_status}</b>
                {h.reason ? ` (${h.reason})` : ""}
              </div>
            ))}
          </div>
        </div>
      </div>

      {o.status === "CANCELLED" && <Alert kind="error">ใบสั่งจองนี้ถูกยกเลิกแล้ว</Alert>}
    </div>
  );
}
