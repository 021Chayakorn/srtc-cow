import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import QRCode from "qrcode";
import { getApplicant } from "@/lib/auth";
import { orderByNo, orderItems } from "@/lib/orders";
import { one, baht, thaiDateTime } from "@/lib/db";
import { promptPayPayload } from "@/lib/promptpay";
import { Header, StatusBadge, Alert } from "@/components/ui";
import { logoutAction, choosePaymentAction, cancelOrderAction } from "../../actions";
import SlipUpload from "./slip-upload";
import SaveQr from "./save-qr";

export default async function OrderPage({ params }: PageProps<"/o/[orderNo]">) {
  const { orderNo } = await params;
  const me = await getApplicant();
  if (!me) redirect("/");

  const o = await orderByNo(orderNo);
  if (!o) notFound();
  if (o.applicant_id !== me.applicantId) redirect("/shop");

  const items = await orderItems(o.id);
  const pp = await one<{ value: { target: string; name: string } }>(
    `SELECT value FROM app_setting WHERE key = 'promptpay'`,
  );
  const target = pp?.value?.target ?? "0000000000";
  const amount = Number(o.total_amount);
  const qrDataUrl =
    o.status === "PENDING_PAYMENT" && o.payment_choice === "TRANSFER"
      ? await QRCode.toDataURL(promptPayPayload(target, amount), { width: 600, margin: 1 })
      : null;

  return (
    <div className="min-h-dvh">
      <Header
        title="ใบสั่งจองของคุณ"
        subtitle={`เลขที่ ${o.order_no}`}
        right={
          <form action={logoutAction}>
            <button className="btn-ghost btn-sm">ออกจากระบบ</button>
          </form>
        }
      />

      <main className="mx-auto max-w-2xl space-y-5 px-5 py-6">
        <div className="card">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-2xl font-bold">{o.full_name}</div>
              <div className="text-lg text-slate-600">
                รหัส {o.applicant_code} · {o.dept_name}
              </div>
            </div>
            <StatusBadge status={o.status} />
          </div>
        </div>

        <div className="card">
          <h2 className="mb-3 text-xl font-bold">รายการที่สั่งจอง</h2>
          <ul className="divide-y divide-slate-200 border-y border-slate-200">
            {items.map((i) => (
              <li key={i.id} className="flex justify-between gap-3 py-3">
                <div>
                  <div className="text-lg font-semibold">{i.product_name}</div>
                  <div className="text-base text-slate-600">
                    {i.size_label ? `ไซซ์/เบอร์ ${i.size_label} · ` : ""}
                    {i.qty} × {baht(i.unit_price)}
                  </div>
                </div>
                <div className="whitespace-nowrap text-lg font-bold">{baht(i.line_total)}</div>
              </li>
            ))}
          </ul>
          <div className="flex justify-between pt-4 text-2xl font-bold text-blue-900">
            <span>รวมทั้งสิ้น</span>
            <span>{baht(o.total_amount)} บาท</span>
          </div>
        </div>

        {/* ---------------- ขั้นตอนชำระเงิน ---------------- */}
        {o.status === "PENDING_PAYMENT" && (
          <>
            {o.expires_at && (
              <Alert kind="warn">
                กรุณาชำระเงินภายใน <b>{thaiDateTime(o.expires_at)}</b> มิฉะนั้นระบบจะยกเลิกใบสั่งจองอัตโนมัติ
              </Alert>
            )}

            {!o.payment_choice && (
              <div className="card space-y-4">
                <h2 className="text-xl font-bold">เลือกวิธีชำระเงิน</h2>
                <form action={choosePaymentAction}>
                  <input type="hidden" name="orderNo" value={o.order_no} />
                  <input type="hidden" name="method" value="TRANSFER" />
                  <button className="btn-primary w-full">โอนเงิน (พร้อมเพย์)</button>
                </form>
                <form action={choosePaymentAction}>
                  <input type="hidden" name="orderNo" value={o.order_no} />
                  <input type="hidden" name="method" value="CASH" />
                  <button className="btn-ghost w-full">จ่ายเงินสด</button>
                </form>
              </div>
            )}

            {o.payment_choice === "CASH" && (
              <div className="card space-y-4 text-center">
                <div className="text-5xl">🏫</div>
                <h2 className="text-2xl font-bold text-blue-900">กรุณาติดต่องานสหการ ที่โรงอาหาร</h2>
                <p className="text-lg text-slate-700">
                  แจ้งเลขที่ใบสั่งจอง <b className="text-2xl">{o.order_no}</b>
                  <br />
                  และชำระเงินสด <b className="text-2xl">{baht(o.total_amount)}</b> บาท
                </p>
                <p className="text-base text-slate-600">
                  เจ้าหน้าที่จะยืนยันการรับเงินในระบบ แล้วออกใบเสร็จให้ทันที
                </p>
                <form action={choosePaymentAction}>
                  <input type="hidden" name="orderNo" value={o.order_no} />
                  <input type="hidden" name="method" value="TRANSFER" />
                  <button className="btn-ghost w-full">เปลี่ยนเป็นโอนเงินแทน</button>
                </form>
              </div>
            )}

            {o.payment_choice === "TRANSFER" && qrDataUrl && (
              <div className="card space-y-4">
                <h2 className="text-xl font-bold">สแกนจ่ายด้วยพร้อมเพย์</h2>
                <SaveQr src={qrDataUrl} orderNo={o.order_no} amount={baht(o.total_amount)} />
                <div className="rounded-xl bg-slate-100 p-4 text-center">
                  <div className="text-base text-slate-600">ยอดที่ต้องโอน (ล็อกจำนวนเงินแล้ว)</div>
                  <div className="text-4xl font-bold text-blue-900">{baht(o.total_amount)} บาท</div>
                  <div className="text-base text-slate-600">{pp?.value?.name}</div>
                </div>
                <Alert kind="info">
                  1. กดปุ่ม <b>บันทึกรูป QR</b> หรือแคปหน้าจอ
                  <br />
                  2. เปิดแอปธนาคาร เลือก <b>สแกน</b> → เลือกรูปที่บันทึกไว้
                  <br />
                  3. โอนเสร็จแล้วกลับมากดปุ่มด้านล่าง
                </Alert>
                <SlipUpload orderNo={o.order_no} />
                <form action={cancelOrderAction}>
                  <input type="hidden" name="orderNo" value={o.order_no} />
                  <button className="w-full text-base text-slate-500 underline">ยกเลิกใบสั่งจองนี้</button>
                </form>
              </div>
            )}
          </>
        )}

        {o.status === "SLIP_REVIEW" && (
          <div className="card space-y-4 text-center">
            <div className="text-5xl">⏳</div>
            <h2 className="text-2xl font-bold text-blue-900">ส่งสลิปแล้ว รอเจ้าหน้าที่ตรวจสอบ</h2>
            <p className="text-lg text-slate-700">
              เมื่อตรวจสอบเรียบร้อย สถานะจะเปลี่ยนเป็น “ชำระแล้ว” และออกใบเสร็จให้อัตโนมัติ
              <br />
              กรุณากลับมาเปิดหน้านี้อีกครั้งด้วยรหัสผู้สมัครเดิม
            </p>
            <SlipUpload orderNo={o.order_no} label="ส่งสลิปใหม่ (กรณีส่งผิด)" compact />
          </div>
        )}

        {(o.status === "PAID" || o.status === "PICKED_UP") && (
          <div className="card space-y-4 text-center">
            <div className="text-5xl">✅</div>
            <h2 className="text-2xl font-bold text-green-800">ชำระเงินเรียบร้อยแล้ว</h2>
            {o.receipt_no && <p className="text-lg">เลขที่ใบเสร็จ <b>{o.receipt_no}</b></p>}
            {o.pickup_date && (
              <p className="text-lg text-slate-700">
                วันนัดรับของ: <b>{new Date(o.pickup_date).toLocaleDateString("th-TH", { dateStyle: "long" })}</b>
                <br />
                นำใบเสร็จนี้มาแสดงเพื่อรับของ
              </p>
            )}
            <Link href={`/o/${o.order_no}/receipt`} className="btn-primary w-full">
              ดู / พิมพ์ใบเสร็จ
            </Link>
            {o.status === "PICKED_UP" && <Alert kind="ok">รับของเรียบร้อยแล้ว</Alert>}
          </div>
        )}

        {o.status === "CANCELLED" && (
          <div className="card space-y-4 text-center">
            <h2 className="text-2xl font-bold text-red-700">ใบสั่งจองนี้ถูกยกเลิก</h2>
            <Link href="/shop" className="btn-primary w-full">สั่งจองใหม่</Link>
          </div>
        )}
      </main>
    </div>
  );
}
