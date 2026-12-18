import Link from "next/link";
import { notFound } from "next/navigation";
import { orderByNo, orderItems, pickupHistory } from "@/lib/orders";
import { IssuePanel } from "@/components/issue-panel";
import { query, baht, thaiDateTime } from "@/lib/db";
import { StatusBadge, Alert } from "@/components/ui";
import { SlipPreview } from "@/components/slip-preview";
import { IconArrowLeft, IconCheck, IconReceipt } from "@/components/icons";
import { CashTake } from "@/components/cash-take";
import { adminCancelOrderAction, extendOrderAction } from "../../actions";

export default async function AdminOrderDetail({ params }: PageProps<"/admin/orders/[orderNo]">) {
  const { orderNo } = await params;
  const o = await orderByNo(orderNo);
  if (!o) notFound();
  const [items, pickups] = await Promise.all([orderItems(o.id), pickupHistory(o.id)]);
  const shownStatus = o.status === "PAID" && items.some((i) => i.issued_qty > 0) ? "PARTIAL" : o.status;
  const history = await query<{ from_status: string | null; to_status: string; created_at: string; reason: string | null }>(
    `SELECT from_status::text, to_status::text, created_at, reason FROM order_status_history
      WHERE order_id=$1 ORDER BY created_at`,
    [o.id],
  );
  const payments = await query<{
    id: number; method: string; status: string; amount: string; created_at: string;
    slip_file_id: string | null; staff_name: string | null; reject_reason: string | null;
    cash_received: string | null; cash_change: string | null;
  }>(
    `SELECT p.id, p.method::text, p.status::text, p.amount, p.created_at, p.slip_file_id::text,
            s.full_name AS staff_name, p.reject_reason, p.cash_received, p.cash_change
       FROM payment p LEFT JOIN staff_user s ON s.id = COALESCE(p.reviewed_by, p.received_by)
      WHERE p.order_id=$1 ORDER BY p.created_at`,
    [o.id],
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="tnum text-xl font-bold text-slate-900 sm:text-2xl">ใบสั่งจอง {o.order_no}</h1>
        <div className="flex items-center gap-2.5">
          <StatusBadge status={shownStatus} />
          <Link href="/admin/orders" className="btn-ghost btn-sm">
            <IconArrowLeft size={16} />
            <span>กลับ</span>
          </Link>
        </div>
      </div>

      {o.status === "CANCELLED" && <Alert kind="error">ใบสั่งจองนี้ถูกยกเลิกแล้ว</Alert>}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="card space-y-4 lg:col-span-2">
          <div>
            <div className="text-xl font-bold text-slate-900">{o.full_name}</div>
            <div className="mt-0.5 text-sm text-slate-600">
              รหัส <span className="tnum font-semibold text-slate-800">{o.applicant_code}</span> · {o.level_name}{" "}
              {o.dept_name} · โทร <span className="tnum">{o.phone ?? "-"}</span>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-sm sm:text-base">
              <thead className="table-head">
                <tr>
                  <th className="p-2.5">รายการ</th>
                  <th className="p-2.5">ไซซ์</th>
                  <th className="p-2.5 text-right">จำนวน</th>
                  <th className="p-2.5 text-right">ราคา</th>
                  <th className="p-2.5 text-right">รวม</th>
                </tr>
              </thead>
              <tbody>
                {items.map((i) => (
                  <tr key={i.id} className="table-row">
                    <td className="p-2.5 font-medium text-slate-900">{i.product_name}</td>
                    <td className="p-2.5">{i.size_label ?? "-"}</td>
                    <td className="tnum p-2.5 text-right">{i.qty}</td>
                    <td className="tnum p-2.5 text-right">{baht(i.unit_price)}</td>
                    <td className="tnum p-2.5 text-right font-semibold">{baht(i.line_total)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-800 bg-slate-50 text-base font-bold text-blue-900">
                  <td className="p-2.5" colSpan={4}>รวมทั้งสิ้น</td>
                  <td className="tnum p-2.5 text-right">{baht(o.total_amount)} บาท</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        <div className="space-y-4">
          <IssuePanel orderId={o.id} status={o.status} items={items} history={pickups} canIssue />
          <div className="card space-y-2.5">
            <h2 className="text-base font-bold text-slate-900">การดำเนินการ</h2>

            {["PENDING_PAYMENT", "SLIP_REVIEW"].includes(o.status) && (
              <div className="rounded-lg border border-green-200 bg-green-50 p-2">
                <div className="mb-1 text-xs font-semibold text-green-900">
                  รับเงินสด {baht(o.total_amount)} ฿ — กรอกเงินที่รับมาเพื่อบันทึกเงินทอน
                </div>
                <CashTake orderId={o.id} due={Number(o.total_amount)} />
              </div>
            )}


            {o.receipt_no && (
              <Link href={`/o/${o.order_no}/receipt`} className="btn-ghost w-full">
                <IconReceipt size={18} />
                <span>ใบเสร็จ {o.receipt_no}</span>
              </Link>
            )}

            <form action={extendOrderAction} className="flex items-center gap-2 pt-1">
              <input type="hidden" name="orderId" value={o.id} />
              <input name="days" type="number" min={1} max={30} defaultValue={2} className="input btn-sm tnum w-20 text-center" />
              <button className="btn-ghost btn-sm flex-1">ต่อเวลาชำระ (วัน)</button>
            </form>

            {o.status !== "CANCELLED" && o.status !== "PICKED_UP" && (
              <form action={adminCancelOrderAction} className="space-y-2 border-t border-slate-200 pt-3">
                <input type="hidden" name="orderId" value={o.id} />
                <input name="reason" placeholder="เหตุผลการยกเลิก" className="input btn-sm w-full" />
                <button className="btn-danger btn-sm w-full">ยกเลิกใบสั่งจอง</button>
              </form>
            )}
          </div>

          <div className="card space-y-2">
            <h2 className="text-base font-bold text-slate-900">การชำระเงิน</h2>
            {payments.length === 0 && <p className="text-sm text-slate-500">ยังไม่มีรายการชำระ</p>}
            {payments.map((p) => (
              <div key={p.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
                <div className="flex justify-between font-semibold text-slate-900">
                  <span>{p.method === "CASH" ? "เงินสด" : "โอนเงิน"}</span>
                  <span className="tnum">{baht(p.amount)} ฿</span>
                </div>
                <div className="mt-0.5 text-xs text-slate-600">
                  {p.status} · {thaiDateTime(p.created_at)} {p.staff_name ? `· โดย ${p.staff_name}` : ""}
                </div>
                {p.cash_received && (
                  <div className="tnum mt-0.5 text-xs text-slate-700">
                    รับเงินมา {baht(p.cash_received)} ฿ · เงินทอน{" "}
                    <b className={Number(p.cash_change ?? 0) > 0 ? "text-amber-700" : "text-slate-600"}>
                      {baht(p.cash_change ?? 0)} ฿
                    </b>
                  </div>
                )}
                {p.reject_reason && <div className="mt-1 text-xs font-semibold text-red-700">เหตุผล: {p.reject_reason}</div>}
                {p.slip_file_id && (
                  <SlipPreview
                    fileId={p.slip_file_id}
                    alt={`สลิปใบสั่งจอง ${o.order_no}`}
                    className="mt-1 inline-block text-xs font-semibold text-blue-700 underline"
                  >
                    ดูรูปสลิป
                  </SlipPreview>
                )}
              </div>
            ))}
          </div>

          <div className="card space-y-2">
            <h2 className="text-base font-bold text-slate-900">ประวัติสถานะ</h2>
            <ul className="space-y-1.5 text-sm text-slate-700">
              {history.map((h, i) => (
                <li key={i} className="rounded-lg bg-slate-50 px-3 py-2">
                  <div className="tnum text-xs text-slate-500">{thaiDateTime(h.created_at)}</div>
                  <div>
                    {h.from_status ?? "เริ่มต้น"} → <b className="text-slate-900">{h.to_status}</b>
                    {h.reason ? ` (${h.reason})` : ""}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
