import Link from "next/link";
import { redirect } from "next/navigation";
import { getApplicant } from "@/lib/auth";
import { activeOrderOf, applicantOrders, catalogForApplicant, activeYear, orderByNo, orderItems, orderingEnabled } from "@/lib/orders";
import { Header, Alert } from "@/components/ui";
import { logoutAction } from "../actions";
import ShopClient from "./shop-client";

export default async function ShopPage({ searchParams }: PageProps<"/shop">) {
  const me = await getApplicant();
  if (!me) redirect("/");
  const sp = await searchParams;
  const editNo = typeof sp.edit === "string" ? sp.edit : null;
  const wantNew = sp.new === "1";

  const orders = await applicantOrders(me.applicantId);
  const paidCount = orders.filter((o) => o.status === "PAID" || o.status === "PICKED_UP").length;

  // โหมดแก้ไข: เฉพาะใบของตัวเองที่ยังไม่ได้ชำระ/ยังไม่ส่งสลิป
  let initial: Record<number, { qty: number; size: string | null }> | undefined;
  if (editNo) {
    const o = await orderByNo(editNo);
    if (!o || o.applicant_id !== me.applicantId) redirect("/shop");
    if (o.status !== "PENDING_PAYMENT") redirect(`/o/${o.order_no}`);
    initial = {};
    for (const i of await orderItems(o.id))
      if (i.catalog_item_id) initial[i.catalog_item_id] = { qty: i.qty, size: i.size_label };
  } else {
    // มีบิลค้างชำระ → ไปที่บิลนั้น (แก้ไขได้จากหน้านั้น)
    const active = await activeOrderOf(me.applicantId);
    if (active) redirect(`/o/${active.order_no}`);
    // เคยสั่งแล้ว → เปิดบิลล่าสุด เว้นแต่กด "สั่งเพิ่ม"
    if (orders.length && !wantNew) redirect(`/o/${orders[0].order_no}`);
  }

  if (!(await orderingEnabled())) {
    const previousOrderNo = editNo ?? orders[0]?.order_no;
    return (
      <div className="min-h-dvh">
        <Header
          title="ระบบสั่งจองเครื่องแบบ"
          right={
            <form action={logoutAction}>
              <button className="btn-danger btn-sm border border-red-800">ออกจากระบบ</button>
            </form>
          }
        />
        <main className="mx-auto max-w-3xl space-y-4 px-4 py-6 sm:px-6">
          <Alert kind="warn">
            ขณะนี้ปิดรับสั่งจองชั่วคราว ไม่สามารถสร้างหรือแก้ไขรายการสั่งจองได้
            ใบสั่งจองเดิมยังสามารถดำเนินการชำระเงินหรือส่งสลิปได้ตามปกติ
          </Alert>
          {previousOrderNo && (
            <Link href={`/o/${previousOrderNo}`} className="btn-ghost inline-flex">
              ดูใบสั่งจองเดิม
            </Link>
          )}
        </main>
      </div>
    );
  }

  const isExtra = !editNo && paidCount > 0;

  const data = await catalogForApplicant(me.applicantId);
  const year = await activeYear();

  return (
    <div className="min-h-dvh pb-32">
      <Header
        title={editNo ? "แก้ไขรายการสั่งจอง" : isExtra ? "สั่งเพิ่ม (บิลใหม่)" : "เลือกเครื่องแบบและอุปกรณ์"}
        subtitle={year?.label}
        right={
          <form action={logoutAction}>
            <button className="btn-danger btn-sm border border-red-800">ออกจากระบบ</button>
          </form>
        }
      />

      {/* แถบข้อมูลผู้สั่งจอง — แยกพื้นผิวชัดเจนจากการ์ดสินค้า */}
      <div className="border-b border-slate-200 bg-slate-100/90">
        <div className="mx-auto max-w-3xl px-4 py-3 sm:px-6">
          <div className="text-xs font-semibold text-slate-500">ผู้สั่งจอง</div>
          <div className="mt-0.5 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
            <div className="text-base font-bold text-slate-900 sm:text-lg">{me.fullName}</div>
            <div className="text-sm text-slate-600">
              <span className="tnum font-medium text-slate-700">{me.applicantCode}</span> · {me.levelName}{" "}
              {me.departmentName}
            </div>
          </div>
        </div>
      </div>

      <main className="mx-auto max-w-3xl space-y-5 px-4 py-4 sm:px-6 sm:py-6">
        {editNo && (
          <Alert kind="info">
            กำลังแก้ไขใบสั่งจอง <b className="tnum">{editNo}</b> — ปรับจำนวน/ไซซ์ หรือเอารายการออกได้ แล้วกดยืนยันเพื่อบันทึก{" "}
            <Link href={`/o/${editNo}`} className="font-semibold underline underline-offset-2">
              ยกเลิกการแก้ไข
            </Link>
          </Alert>
        )}
        {isExtra && (
          <Alert kind="info">
            นี่คือ<b>บิลใหม่</b>แยกจากใบเดิมที่ชำระแล้ว เลือกเฉพาะของที่ต้องการเพิ่ม{" "}
            <Link href={`/o/${orders[0].order_no}`} className="font-semibold underline underline-offset-2">
              กลับไปใบเดิม
            </Link>
          </Alert>
        )}
        {!data ? (
          <Alert kind="error">
            ยังไม่มีใบสั่งจองสำหรับแผนกวิชานี้ กรุณาติดต่องานสหการ โรงอาหาร
          </Alert>
        ) : (
          <>
            <section className="overflow-hidden rounded-2xl border border-blue-200 bg-white shadow-sm">
              <div className="border-b border-blue-100 bg-blue-50/60 px-4 py-4 sm:px-6">
                <span className="inline-flex items-center rounded-full border border-blue-200 bg-white px-3 py-1 text-xs font-bold text-blue-900">
                  ขั้นตอนที่ 1 จาก 3
                </span>
                <h2 className="mt-2 text-lg font-bold text-slate-900 sm:text-xl">
                  เลือกสินค้าและจำนวนที่ต้องการ
                </h2>
                <p className="mt-1 text-sm text-slate-700">
                  {isExtra
                    ? "เลือกสินค้าที่ต้องการสั่งเพิ่ม ปรับจำนวนและเลือกไซซ์ก่อนตรวจสอบรายการ"
                    : "รายการจำเป็นถูกเลือกไว้ให้แล้ว สามารถปรับจำนวนและเลือกไซซ์ก่อนตรวจสอบรายการ"}
                </p>
              </div>
              <ol aria-label="ขั้นตอนการสั่งจอง" className="grid grid-cols-3 divide-x divide-slate-200">
                {[
                  { number: "1", label: "เลือกสินค้า", active: true },
                  { number: "2", label: "ตรวจสอบรายการ", active: false },
                  { number: "3", label: "ชำระเงิน", active: false },
                ].map((step) => (
                  <li
                    key={step.number}
                    aria-current={step.active ? "step" : undefined}
                    className="flex items-center justify-center gap-2 px-2 py-3 text-center sm:gap-2.5 sm:py-4"
                  >
                    <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                      step.active ? "bg-blue-700 text-white" : "border border-slate-300 bg-white text-slate-700"
                    }`}>
                      {step.number}
                    </span>
                    <span className={`text-xs font-semibold sm:text-sm ${
                      step.active ? "text-blue-900" : "text-slate-700"
                    }`}>
                      {step.label}
                    </span>
                  </li>
                ))}
              </ol>
            </section>
            <ShopClient
              items={data.items}
              initial={initial}
              editOrderNo={editNo ?? undefined}
              enforceRequired={paidCount === 0}
            />
          </>
        )}
      </main>
    </div>
  );
}
