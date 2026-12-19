import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import QRCode from "qrcode";
import { getApplicant } from "@/lib/auth";
import { activeOrderOf, applicantOrders, orderByNo, orderItems } from "@/lib/orders";
import { one, baht, thaiDateTime } from "@/lib/db";
import { promptPayPayload } from "@/lib/promptpay";
import { Header, StatusBadge, Alert } from "@/components/ui";
import {
  IconBanknote,
  IconBuilding,
  IconCheckCircle,
  IconChevronRight,
  IconClock,
  IconQrCode,
  IconReceipt,
  IconXCircle,
} from "@/components/icons";
import { logoutAction, choosePaymentAction, cancelOrderAction } from "../../actions";
import SlipUpload from "./slip-upload";
import SaveQr from "./save-qr";
import Countdown from "./countdown";

export default async function OrderPage({ params }: PageProps<"/o/[orderNo]">) {
  const { orderNo } = await params;
  const me = await getApplicant();
  if (!me) redirect("/");

  const o = await orderByNo(orderNo);
  if (!o) notFound();
  if (o.applicant_id !== me.applicantId) redirect("/shop");

  const items = await orderItems(o.id);
  const allOrders = await applicantOrders(me.applicantId);
  const unpaid = await activeOrderOf(me.applicantId);
  const transferSetting = await one<{ value: { enabled?: boolean } }>(
    `SELECT value FROM app_setting WHERE key = 'transfer'`,
  );
  const transferOn = transferSetting?.value?.enabled !== false; // ไม่เคยตั้งค่า = เปิดไว้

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
        subtitle={o.order_no}
        right={
          <form action={logoutAction}>
            <button className="btn-danger btn-sm border border-red-800">ออกจากระบบ</button>
          </form>
        }
      />

      <main className="mx-auto max-w-xl space-y-4 px-4 py-4 sm:px-6 sm:py-6">
        <section className="card flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-lg font-bold text-slate-900">{o.full_name}</div>
            <div className="text-sm text-slate-600">
              <span className="tnum">{o.applicant_code}</span> · {o.dept_name}
            </div>
          </div>
          <StatusBadge status={o.status} />
        </section>

        {o.status === "PENDING_PAYMENT" && (
          <section className="card flex flex-wrap items-center justify-between gap-3">
            <p className="min-w-0 flex-1 text-sm text-slate-700">
              ยังไม่ได้ชำระเงิน — <b>แก้ไขรายการ</b> (เพิ่ม/ลด/เปลี่ยนไซซ์) ได้จนกว่าจะส่งสลิปหรือชำระเงิน
            </p>
            <Link href={`/shop?edit=${o.order_no}`} className="btn-ghost btn-sm shrink-0">
              แก้ไขรายการ
            </Link>
          </section>
        )}

        {/* ---------------- ขั้นตอนชำระเงิน / สถานะปัจจุบัน ---------------- */}
        {o.status === "PENDING_PAYMENT" && (
          <>
            {o.expires_at && (
              <Alert kind="warn">
                กรุณาชำระภายใน <b className="tnum">{thaiDateTime(o.expires_at)}</b>
                <Countdown expiresAt={new Date(o.expires_at).toISOString()} />
              </Alert>
            )}

            {!o.payment_choice && (
              <section className="card space-y-3">
                <div className="flex items-baseline justify-between">
                  <h2 className="text-lg font-bold text-slate-900">เลือกวิธีชำระเงิน</h2>
                  <span className="tnum text-lg font-bold text-blue-900">{baht(o.total_amount)} บาท</span>
                </div>

                {transferOn && (
                <form action={choosePaymentAction}>
                  <input type="hidden" name="orderNo" value={o.order_no} />
                  <input type="hidden" name="method" value="TRANSFER" />
                  <button className="flex w-full items-center gap-3.5 rounded-xl bg-blue-700 p-4 text-left text-white transition hover:bg-blue-800 active:scale-[0.99]">
                    <IconQrCode size={26} />
                    <span className="flex-1">
                      <span className="block text-lg font-bold">โอนเงิน (พร้อมเพย์ QR)</span>
                      <span className="block text-sm text-blue-100">สแกนผ่านแอปธนาคาร ยอดเงินล็อกอัตโนมัติ</span>
                    </span>
                    <IconChevronRight size={22} />
                  </button>
                </form>
                )}

                {!transferOn && (
                  <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm font-semibold text-amber-900">
                    ขณะนี้ปิดรับชำระด้วยการโอน กรุณาชำระเป็นเงินสดที่งานสหการ โรงอาหาร
                  </p>
                )}

                <form action={choosePaymentAction}>
                  <input type="hidden" name="orderNo" value={o.order_no} />
                  <input type="hidden" name="method" value="CASH" />
                  <button className="flex w-full items-center gap-3.5 rounded-xl border border-slate-300 bg-white p-4 text-left text-slate-900 transition hover:bg-slate-50 active:scale-[0.99]">
                    <IconBanknote size={26} className="text-slate-700" />
                    <span className="flex-1">
                      <span className="block text-lg font-bold">จ่ายเงินสด</span>
                      <span className="block text-sm text-slate-500">ชำระที่งานสหการ โรงอาหาร</span>
                    </span>
                    <IconChevronRight size={22} className="text-slate-400" />
                  </button>
                </form>
              </section>
            )}

            {o.payment_choice === "CASH" && (
              <section className="card space-y-4 text-center">
                <div className="flex justify-center text-blue-800">
                  <IconBuilding size={36} />
                </div>
                <h2 className="text-xl font-bold text-slate-900">ติดต่องานสหการ ที่โรงอาหาร</h2>

                <div className="grid grid-cols-2 divide-x divide-slate-200 rounded-xl bg-slate-50 p-4">
                  <div className="pr-3">
                    <div className="text-xs text-slate-500">เลขที่ใบสั่งจอง</div>
                    <div className="tnum mt-0.5 text-lg font-bold text-slate-900">{o.order_no}</div>
                  </div>
                  <div className="pl-3">
                    <div className="text-xs text-slate-500">ยอดชำระ</div>
                    <div className="tnum mt-0.5 text-lg font-bold text-blue-900">{baht(o.total_amount)} บาท</div>
                  </div>
                </div>

                {transferOn && (
                  <form action={choosePaymentAction}>
                    <input type="hidden" name="orderNo" value={o.order_no} />
                    <input type="hidden" name="method" value="TRANSFER" />
                    <button className="btn-ghost w-full">เปลี่ยนเป็นโอนเงินแทน</button>
                  </form>
                )}
              </section>
            )}

            {o.payment_choice === "TRANSFER" && qrDataUrl && (
              <section className="card space-y-4">
                <div className="text-center">
                  <div className="text-sm text-slate-500">ยอดที่ต้องโอน (พร้อมเพย์)</div>
                  <div className="tnum text-3xl font-bold text-blue-900">{baht(o.total_amount)} บาท</div>
                  {pp?.value?.name && <div className="mt-0.5 text-sm text-slate-600">{pp.value.name}</div>}
                </div>

                <SaveQr src={qrDataUrl} orderNo={o.order_no} amount={baht(o.total_amount)} />

                <p className="text-center text-sm font-semibold text-slate-700">
                  กรุณาแคปหน้าจอ QR → สแกนในแอปธนาคาร → กดปุ่มสีเขียวด้านล่างเพื่อส่งสลิป
                </p>

                <SlipUpload orderNo={o.order_no} />

                <form action={cancelOrderAction} className="text-center">
                  <input type="hidden" name="orderNo" value={o.order_no} />
                  <button className="text-sm font-medium text-slate-500 underline underline-offset-4 hover:text-red-700">
                    ยกเลิกใบสั่งจองนี้
                  </button>
                </form>
              </section>
            )}
          </>
        )}

        {o.status === "SLIP_REVIEW" && (
          <section className="card space-y-3 text-center">
            <div className="flex justify-center text-blue-700">
              <IconClock size={36} />
            </div>
            <h2 className="text-xl font-bold text-slate-900">ส่งสลิปแล้ว รอเจ้าหน้าที่ตรวจสอบ</h2>
            <p className="text-base text-slate-600">
              เมื่อตรวจสอบเรียบร้อย ระบบจะออกใบเสร็จให้ในหน้านี้โดยอัตโนมัติ
            </p>
            <div className="pt-1">
              <SlipUpload orderNo={o.order_no} label="ส่งสลิปใหม่ (กรณีส่งผิด)" compact />
            </div>
          </section>
        )}

        {(o.status === "PAID" || o.status === "PICKED_UP") && (
          <section className="card space-y-4 text-center">
            <div className="flex justify-center text-emerald-700">
              <IconCheckCircle size={40} />
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900">ชำระเงินเรียบร้อยแล้ว</h2>
              {o.receipt_no && (
                <p className="mt-1 text-base text-slate-600">
                  ใบเสร็จเลขที่ <b className="tnum text-slate-900">{o.receipt_no}</b>
                </p>
              )}
            </div>

            {o.pickup_date && (
              <div className="rounded-xl bg-slate-50 p-3.5 text-base text-slate-700">
                วันนัดรับของ:{" "}
                <b className="text-slate-900">
                  {new Date(o.pickup_date).toLocaleDateString("th-TH", { dateStyle: "long" })}
                </b>
              </div>
            )}

            <Link href={`/o/${o.order_no}/receipt`} className="btn-primary w-full">
              <IconReceipt size={20} />
              <span>ดู / พิมพ์ใบเสร็จ</span>
            </Link>

            {unpaid ? (
              <Link href={`/o/${unpaid.order_no}`} className="btn-ghost w-full">
                มีบิลสั่งเพิ่ม {unpaid.order_no} รอชำระ →
              </Link>
            ) : (
              <Link href="/shop?new=1" className="btn-ghost w-full">
                + สั่งซื้อเพิ่ม (เปิดบิลใหม่)
              </Link>
            )}

            {o.status === "PICKED_UP" && <Alert kind="ok">รับของครบเรียบร้อยแล้ว</Alert>}
            {o.status === "PAID" && items.some((i) => i.issued_qty > 0) && (
              <Alert kind="warn">
                รับของไปแล้วบางส่วน · ยังค้างรับ:{" "}
                {items
                  .filter((i) => i.qty > i.issued_qty)
                  .map((i) => `${i.product_name}${i.size_label ? ` (${i.size_label})` : ""} ×${i.qty - i.issued_qty}`)
                  .join(", ")}
              </Alert>
            )}
          </section>
        )}

        {o.status === "CANCELLED" && (
          <section className="card space-y-4 text-center">
            <div className="flex justify-center text-red-600">
              <IconXCircle size={36} />
            </div>
            <h2 className="text-xl font-bold text-slate-900">ใบสั่งจองนี้ถูกยกเลิก</h2>
            <Link href={unpaid ? `/o/${unpaid.order_no}` : "/shop?new=1"} className="btn-primary w-full">
              {unpaid ? `ไปที่ใบสั่งจอง ${unpaid.order_no}` : "สั่งจองใหม่"}
            </Link>
          </section>
        )}

        {/* รายการที่สั่งจอง */}
        <section className="card">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900">รายการที่สั่งจอง ({items.length})</h2>
            {o.status === "PENDING_PAYMENT" && (
              <Link href={`/shop?edit=${o.order_no}`} className="text-sm font-semibold text-blue-700 underline underline-offset-4">
                แก้ไข
              </Link>
            )}
          </div>
          <ul className="divide-y divide-slate-200 border-y border-slate-200">
            {items.map((i) => (
              <li key={i.id} className="flex items-start justify-between gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <div className="text-base font-semibold text-slate-900">{i.product_name}</div>
                  <div className="tnum text-sm text-slate-600">
                    {i.size_label ? `ไซซ์ ${i.size_label} · ` : ""}
                    {i.qty} × {baht(i.unit_price)}
                  </div>
                </div>
                <div className="tnum whitespace-nowrap text-base font-bold text-slate-900">{baht(i.line_total)}</div>
              </li>
            ))}
          </ul>
          <div className="flex items-center justify-between pt-3 text-lg font-bold text-blue-900">
            <span>รวมทั้งสิ้น</span>
            <span className="tnum">{baht(o.total_amount)} บาท</span>
          </div>
        </section>

        {allOrders.length > 1 && (
          <section className="card">
            <h2 className="mb-2 text-base font-bold text-slate-900">ใบสั่งจองทั้งหมดของคุณ ({allOrders.length} บิล)</h2>
            <ul className="divide-y divide-slate-200 border-y border-slate-200">
              {allOrders.map((x) => (
                <li key={x.order_no}>
                  <Link
                    href={`/o/${x.order_no}`}
                    aria-current={x.order_no === o.order_no ? "page" : undefined}
                    className={`flex items-center justify-between gap-3 py-2.5 ${x.order_no === o.order_no ? "font-bold" : ""}`}
                  >
                    <span className="tnum text-slate-900">{x.order_no}</span>
                    <span className="flex items-center gap-2">
                      <span className="tnum text-sm text-slate-700">{baht(x.total_amount)} ฿</span>
                      <StatusBadge status={x.status} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </div>
  );
}
