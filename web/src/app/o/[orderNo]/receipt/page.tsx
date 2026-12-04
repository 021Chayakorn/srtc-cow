import { notFound, redirect } from "next/navigation";
import { getApplicant, getStaff } from "@/lib/auth";
import { orderByNo, orderItems } from "@/lib/orders";
import { baht, thaiDateTime, one } from "@/lib/db";
import PrintButton from "./print-button";

export default async function ReceiptPage({ params }: PageProps<"/o/[orderNo]/receipt">) {
  const { orderNo } = await params;
  const o = await orderByNo(orderNo);
  if (!o) notFound();

  const me = await getApplicant();
  const staff = await getStaff();
  if (!staff && (!me || me.applicantId !== o.applicant_id)) redirect("/");
  if (!o.receipt_no) redirect(`/o/${orderNo}`);

  const items = await orderItems(o.id);
  const r = await one<{ issued_at: string; receipt_no: string; amount: string }>(
    `SELECT issued_at, receipt_no, amount FROM receipt WHERE order_id = $1 AND void_at IS NULL`,
    [o.id],
  );

  return (
    <div className="mx-auto max-w-2xl px-5 py-8">
      <div className="rounded-2xl border-2 border-slate-800 bg-white p-8">
        <div className="text-center">
          <div className="text-xl font-bold">วิทยาลัยเทคนิคสุราษฎร์ธานี</div>
          <div className="text-lg">กิจกรรมส่งเสริมสหการ</div>
          <div className="mt-3 text-2xl font-bold">ใบเสร็จรับเงิน</div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-2 text-lg">
          <div>เลขที่ใบเสร็จ: <b>{r?.receipt_no}</b></div>
          <div className="text-right">วันที่: {thaiDateTime(r?.issued_at)}</div>
          <div>เลขที่ใบสั่งจอง: <b>{o.order_no}</b></div>
          <div className="text-right">
            วิธีชำระ: {o.payment_method === "CASH" ? "เงินสด" : "โอนเงิน"}
          </div>
          <div className="col-span-2">ได้รับเงินจาก: <b>{o.full_name}</b> ({o.applicant_code})</div>
          <div className="col-span-2">แผนกวิชา: {o.level_name} {o.dept_name}</div>
        </div>

        <table className="mt-6 w-full text-lg">
          <thead>
            <tr className="border-y-2 border-slate-800 text-left">
              <th className="py-2">รายการ</th>
              <th className="py-2 text-center">จำนวน</th>
              <th className="py-2 text-right">รวม</th>
            </tr>
          </thead>
          <tbody>
            {items.map((i) => (
              <tr key={i.id} className="border-b border-slate-300">
                <td className="py-2">
                  {i.product_name}
                  {i.size_label ? ` (${i.size_label})` : ""}
                </td>
                <td className="py-2 text-center">{i.qty}</td>
                <td className="py-2 text-right">{baht(i.line_total)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-slate-800 text-xl font-bold">
              <td className="py-3" colSpan={2}>รวมทั้งสิ้น</td>
              <td className="py-3 text-right">{baht(r?.amount ?? o.total_amount)} บาท</td>
            </tr>
          </tfoot>
        </table>

        {o.pickup_date && (
          <p className="mt-6 text-center text-lg">
            วันนัดรับของ:{" "}
            <b>{new Date(o.pickup_date).toLocaleDateString("th-TH", { dateStyle: "long" })}</b>
            <br />
            <span className="text-base text-slate-600">กรุณานำใบเสร็จนี้มาแสดงในวันรับของ</span>
          </p>
        )}

        <div className="mt-10 text-center text-lg">
          <div>ลงชื่อ ...........................................</div>
          <div className="text-base text-slate-600">เจ้าหน้าที่การเงิน</div>
        </div>

        <div className="mt-6 text-center text-sm text-slate-400">DEVELOP BY UKC_TEAM</div>
      </div>

      <PrintButton backHref={`/o/${o.order_no}`} />
    </div>
  );
}
