import { redirect } from "next/navigation";
import { getApplicant } from "@/lib/auth";
import { activeOrderOf, catalogForApplicant, activeYear } from "@/lib/orders";
import { Header, Alert } from "@/components/ui";
import { logoutAction } from "../actions";
import ShopClient from "./shop-client";

export default async function ShopPage() {
  const me = await getApplicant();
  if (!me) redirect("/");

  const active = await activeOrderOf(me.applicantId);
  if (active) redirect(`/o/${active.order_no}`);

  const data = await catalogForApplicant(me.applicantId);
  const year = await activeYear();

  return (
    <div className="min-h-dvh pb-32">
      <Header
        title="เลือกเครื่องแบบและอุปกรณ์"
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

      <main className="mx-auto max-w-3xl space-y-3 px-4 py-4 sm:px-6 sm:py-5">
        {!data ? (
          <Alert kind="error">
            ยังไม่มีใบสั่งจองสำหรับแผนกวิชานี้ กรุณาติดต่องานสหการ โรงอาหาร
          </Alert>
        ) : (
          <>
            <div className="flex items-baseline justify-between px-0.5">
              <h2 className="text-sm font-bold text-slate-600">
                รายการสินค้า ({data.items.length} รายการ)
              </h2>
            </div>
            <ShopClient items={data.items} />
          </>
        )}
      </main>
    </div>
  );
}
