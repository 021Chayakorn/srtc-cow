import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getStaff } from "@/lib/auth";
import { orderByNo, orderItems } from "@/lib/orders";
import { baht, thaiDateTime } from "@/lib/db";
import { Header, StatusBadge } from "@/components/ui";

export default async function StaffOrderView({ params }: PageProps<"/staff/orders/[orderNo]">) {
  const me = await getStaff();
  if (!me) redirect("/staff/login");
  const { orderNo } = await params;
  const o = await orderByNo(orderNo);
  if (!o) notFound();
  const items = await orderItems(o.id);

  return (
    <div className="min-h-dvh">
      <Header title="รายการสั่งของนักเรียน" subtitle={`เลขที่ ${o.order_no}`} right={<Link href="/staff" className="btn-ghost btn-sm">กลับ</Link>} />
      <main className="mx-auto max-w-3xl space-y-5 px-5 py-6">
        <div className="card">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xl font-bold">{o.full_name}</div>
              <div className="text-base text-slate-600">รหัส {o.applicant_code} · {o.level_name} {o.dept_name}</div>
              <div className="text-base text-slate-500">สั่งเมื่อ {thaiDateTime(o.created_at)}</div>
            </div>
            <StatusBadge status={o.status} />
          </div>
        </div>

        <div className="card overflow-x-auto p-0">
          <table className="w-full text-left text-base">
            <thead className="bg-slate-100">
              <tr><th className="p-3">รายการ</th><th className="p-3">ไซซ์</th><th className="p-3 text-right">จำนวน</th><th className="p-3 text-right">รวม</th></tr>
            </thead>
            <tbody>
              {items.map((i) => (
                <tr key={i.id} className="border-t border-slate-200">
                  <td className="p-3">{i.product_name}</td>
                  <td className="p-3">{i.size_label ?? "-"}</td>
                  <td className="p-3 text-right">{i.qty}</td>
                  <td className="p-3 text-right">{baht(i.line_total)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-800 text-lg font-bold">
                <td className="p-3" colSpan={3}>รวมทั้งสิ้น</td>
                <td className="p-3 text-right">{baht(o.total_amount)}</td>
              </tr>
            </tfoot>
          </table>
        </div>

        {o.receipt_no && <div className="card text-lg">เลขที่ใบเสร็จ: <b>{o.receipt_no}</b></div>}
      </main>
    </div>
  );
}
