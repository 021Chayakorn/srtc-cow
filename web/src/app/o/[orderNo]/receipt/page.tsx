import { notFound, redirect } from "next/navigation";
import { getApplicant, getStaff } from "@/lib/auth";
import { orderByNo, orderItems } from "@/lib/orders";
import { baht, thaiDateTime, one } from "@/lib/db";
import { BrandMark } from "@/components/ui";
import PrintButton from "./print-button";

/** ค่าประมาณความสูง (px) ตอนพิมพ์ — A4 สูง 297mm ≈ 1123px หักขอบ 2×10mm เหลือ ≈ 1047px */
const RECEIPT_PAGE_PX = 990;
const RECEIPT_BASE_PX = 750; // วัดจริง: ส่วนคงที่ ≈ 728px
const RECEIPT_ROW_PX = 46; // วัดจริง: แถวละ ≈ 44px

export default async function ReceiptPage({ params }: PageProps<"/o/[orderNo]/receipt">) {
  const me = await getApplicant();
  const staff = await getStaff();
  if (!staff && !me) redirect("/");

  const { orderNo } = await params;
  const o = await orderByNo(orderNo);
  if (!o) notFound();

  if (!staff && (!me || me.applicantId !== o.applicant_id)) redirect("/");
  if (!o.receipt_no) redirect(`/o/${orderNo}`);

  const items = await orderItems(o.id);
  const r = await one<{ issued_at: string; receipt_no: string; amount: string }>(
    `SELECT issued_at, receipt_no, amount FROM receipt WHERE order_id = $1 AND void_at IS NULL`,
    [o.id],
  );

  // ย่อให้พอดีกระดาษ A4 หน้าเดียวเสมอ (ประมาณความสูงจากจำนวนรายการ; ปรับละเอียดอีกชั้นด้วย FitToPage)
  const est = RECEIPT_BASE_PX + items.length * RECEIPT_ROW_PX;
  const fit = Math.min(1, RECEIPT_PAGE_PX / est);

  return (
    <div className="receipt-page mx-auto max-w-2xl px-4 py-6 sm:px-6 sm:py-8">
      <div
        id="receipt-sheet"
        className="receipt-sheet rounded-xl border border-slate-800 bg-white p-5 sm:p-8 print:rounded-none print:border"
      >
        {/* ตอนพิมพ์ย่อขนาดตัวอักษรฐาน (rem) ทั้งใบ — ระยะ/ตัวอักษรย่อตามกันหมด เลยไม่ล้นไปหน้า 2 */}
        <style>{`@media print { html { font-size: ${(16 * fit).toFixed(2)}px !important; } }`}</style>
        <div className="border-b border-slate-200 pb-4 text-center">
          <div className="receipt-logo mb-2 flex justify-center">
            <BrandMark size="lg" />
          </div>
          <div className="text-lg font-bold text-slate-900">วิทยาลัยเทคนิคสุราษฎร์ธานี</div>
          <div className="text-sm text-slate-600">กิจกรรมส่งเสริมสหการ</div>
          <div className="mt-2 text-2xl font-bold text-slate-900">ใบเสร็จรับเงิน</div>
        </div>

        <div className="mt-5 grid gap-y-1.5 text-sm sm:grid-cols-2 sm:text-base">
          <div>เลขที่ใบเสร็จ: <b className="tnum">{r?.receipt_no}</b></div>
          <div className="sm:text-right">วันที่: <span className="tnum">{thaiDateTime(r?.issued_at)}</span></div>
          <div>เลขที่ใบสั่งจอง: <b className="tnum">{o.order_no}</b></div>
          <div className="sm:text-right">วิธีชำระ: <b>{o.payment_method === "CASH" ? "เงินสด" : "โอนเงิน"}</b></div>
          <div className="sm:col-span-2">ได้รับเงินจาก: <b>{o.full_name}</b> <span className="tnum text-slate-600">({o.applicant_code})</span></div>
          <div className="sm:col-span-2">แผนกวิชา: <b>{o.level_name} {o.dept_name}</b></div>
        </div>

        <table className="mt-5 w-full text-sm sm:text-base">
          <thead>
            <tr className="border-y-2 border-slate-800 text-left">
              <th className="py-2">รายการ</th>
              <th className="py-2 text-center">จำนวน</th>
              <th className="py-2 text-right">รวม</th>
            </tr>
          </thead>
          <tbody>
            {items.map((i) => (
              <tr key={i.id} className="border-b border-slate-200">
                <td className="py-2">
                  {i.product_name}
                  {i.size_label ? ` (${i.size_label})` : ""}
                </td>
                <td className="tnum py-2 text-center">{i.qty}</td>
                <td className="tnum py-2 text-right">{baht(i.line_total)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-slate-800 text-lg font-bold">
              <td className="py-3" colSpan={2}>รวมทั้งสิ้น</td>
              <td className="tnum py-3 text-right">{baht(r?.amount ?? o.total_amount)} บาท</td>
            </tr>
          </tfoot>
        </table>

        {o.pickup_date && (
          <p className="mt-5 text-center text-sm sm:text-base">
            วันนัดรับของ: <b>{new Date(o.pickup_date).toLocaleDateString("th-TH", { dateStyle: "long" })}</b>
            <br />
            <span className="text-slate-500">กรุณานำใบเสร็จนี้มาแสดงในวันรับของ</span>
          </p>
        )}

        <div className="mt-10 flex justify-center text-sm sm:text-base">
          <div className="space-y-2 text-center leading-relaxed">
            <div>ลงชื่อ ...........................................</div>
            <div className="pl-10">(...........................................)</div>
            <div>ตำแหน่ง ...........................................</div>
          </div>
        </div>
      </div>

      <PrintButton backHref={`/o/${o.order_no}`} />
    </div>
  );
}
