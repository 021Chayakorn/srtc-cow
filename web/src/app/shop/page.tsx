import { redirect } from "next/navigation";
import Link from "next/link";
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
    <div className="min-h-dvh pb-40">
      <Header
        title="สั่งจองเครื่องแบบและอุปกรณ์"
        subtitle={year?.label}
        right={
          <form action={logoutAction}>
            <button className="btn-ghost btn-sm">ออกจากระบบ</button>
          </form>
        }
      />

      <main className="mx-auto max-w-4xl space-y-5 px-5 py-6">
        <div className="card">
          <div className="text-2xl font-bold text-slate-900">{me.fullName}</div>
          <div className="text-lg text-slate-600">
            รหัส {me.applicantCode} · {me.levelName} {me.departmentName}
          </div>
        </div>

        {!data ? (
          <Alert kind="error">
            ยังไม่มีใบสั่งจองสำหรับแผนกวิชานี้ กรุณาติดต่องานสหการ ที่โรงอาหาร
          </Alert>
        ) : (
          <>
            <Alert kind="info">
              เลือกจำนวนที่ต้องการ แล้วกดปุ่ม <b>ตรวจสอบรายการ</b> ด้านล่าง
              <br />
              รายการที่มีเครื่องหมาย <span className="font-bold text-red-600">*</span> ต้องสั่งทุกคน
            </Alert>
            <ShopClient items={data.items} />
          </>
        )}

        <div className="pt-4 text-center">
          <Link href="/" className="text-base text-slate-500 underline">
            กลับหน้าแรก
          </Link>
        </div>
      </main>
    </div>
  );
}
