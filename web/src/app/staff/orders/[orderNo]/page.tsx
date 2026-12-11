import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getStaff } from "@/lib/auth";
import { orderByNo, orderItems, pickupHistory } from "@/lib/orders";
import { IssuePanel } from "@/components/issue-panel";
import { baht, thaiDateTime } from "@/lib/db";
import { Header, StatusBadge } from "@/components/ui";
import { IconArrowLeft, IconReceipt } from "@/components/icons";

export default async function StaffOrderView({ params }: PageProps<"/staff/orders/[orderNo]">) {
  const me = await getStaff();
  if (!me) redirect("/staff/login");
  const { orderNo } = await params;
  const o = await orderByNo(orderNo);
  if (!o) notFound();
  const [items, pickups] = await Promise.all([orderItems(o.id), pickupHistory(o.id)]);
  const shownStatus = o.status === "PAID" && items.some((i) => i.issued_qty > 0) ? "PARTIAL" : o.status;
  const canIssue = me.roles.some((r) => r === "ADMIN" || r === "ISSUER");

  return (
    <div className="min-h-dvh">
      <Header
        title="รายการสั่งจอง"
        subtitle={o.order_no}
        right={
          <Link href="/staff" className="btn-ghost btn-sm">
            <IconArrowLeft size={16} />
            <span>กลับ</span>
          </Link>
        }
      />
      <main className="mx-auto max-w-3xl space-y-4 px-4 py-5 sm:px-6">
        <div className="card flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="text-lg font-bold text-slate-900">{o.full_name}</div>
            <div className="text-sm text-slate-600">
              <span className="tnum">{o.applicant_code}</span> · {o.level_name} {o.dept_name}
            </div>
            <div className="mt-0.5 text-xs text-slate-500">สั่งเมื่อ {thaiDateTime(o.created_at)}</div>
          </div>
          <StatusBadge status={shownStatus} />
        </div>

        <div className="table-shell overflow-x-auto">
          <table className="w-full text-left text-sm sm:text-base">
            <thead className="table-head">
              <tr>
                <th className="p-3">รายการ</th>
                <th className="p-3">ไซซ์</th>
                <th className="p-3 text-right">จำนวน</th>
                <th className="p-3 text-right">รวม</th>
              </tr>
            </thead>
            <tbody>
              {items.map((i) => (
                <tr key={i.id} className="table-row">
                  <td className="p-3 font-medium text-slate-900">{i.product_name}</td>
                  <td className="p-3">{i.size_label ?? "-"}</td>
                  <td className="tnum p-3 text-right">{i.qty}</td>
                  <td className="tnum p-3 text-right font-semibold">{baht(i.line_total)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-800 bg-slate-50 text-base font-bold text-blue-900">
                <td className="p-3" colSpan={3}>รวมทั้งสิ้น</td>
                <td className="tnum p-3 text-right">{baht(o.total_amount)} บาท</td>
              </tr>
            </tfoot>
          </table>
        </div>

        <IssuePanel orderId={o.id} status={o.status} items={items} history={pickups} canIssue={canIssue} />

        {o.receipt_no && (
          <div className="card flex flex-wrap items-center justify-between gap-3">
            <div className="text-base">
              ใบเสร็จเลขที่ <b className="tnum text-slate-900">{o.receipt_no}</b>
            </div>
            <Link href={`/o/${o.order_no}/receipt`} className="btn-primary btn-sm">
              <IconReceipt size={16} />
              <span>ดูใบเสร็จ</span>
            </Link>
          </div>
        )}
      </main>
    </div>
  );
}
