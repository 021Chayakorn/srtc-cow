import { notFound, redirect } from "next/navigation";
import { getApplicant, getStaff } from "@/lib/auth";
import { orderByNo, orderItems } from "@/lib/orders";
import { one } from "@/lib/db";
import { ReceiptSheet } from "@/components/receipt-sheet";
import PrintButton from "./print-button";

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
  const r = await one<{
    issued_at: string; receipt_no: string; amount: string; issued_by_name: string | null;
  }>(
    `SELECT r.issued_at, r.receipt_no, r.amount, s.full_name AS issued_by_name
       FROM receipt r
       LEFT JOIN staff_user s ON s.id = r.issued_by
      WHERE r.order_id = $1 AND r.void_at IS NULL`,
    [o.id],
  );

  return (
    <div className="receipt-page mx-auto max-w-2xl px-4 py-6 sm:px-6 sm:py-8">
      <ReceiptSheet
        o={{
          order_no: o.order_no,
          total_amount: o.total_amount,
          full_name: o.full_name,
          applicant_code: o.applicant_code,
          dept_name: o.dept_name,
          level_name: o.level_name,
          pickup_date: o.pickup_date,
          payment_method: o.payment_method,
          cash_received: o.cash_received,
          cash_change: o.cash_change,
        }}
        items={items}
        r={r}
      />
      <PrintButton backHref={`/o/${o.order_no}`} />
    </div>
  );
}
