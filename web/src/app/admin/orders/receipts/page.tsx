import Link from "next/link";
import { departments, receiptsForPrint } from "@/lib/staff-data";
import { baht } from "@/lib/db";
import { levelShort } from "@/lib/level";
import { ReceiptSheet, receiptFit } from "@/components/receipt-sheet";
import PrintButton from "@/app/o/[orderNo]/receipt/print-button";

export default async function PrintDepartmentReceipts({ searchParams }: PageProps<"/admin/orders/receipts">) {
  const sp = await searchParams;
  const depts = await departments();
  const deptCode = typeof sp.dept === "string" ? sp.dept : "";
  const dept = depts.find((d) => d.code === deptCode || String(d.id) === deptCode);
  const q = typeof sp.q === "string" && sp.q.trim() ? sp.q.trim() : null;

  const list = await receiptsForPrint(dept?.id ?? null, q);
  const total = list.reduce((s, r) => s + Number(r.amount), 0);
  // ใช้ขนาดตัวอักษรเดียวกันทุกใบ โดยยึดใบที่มีรายการมากที่สุด จะได้ไม่ล้นไปหน้าถัดไป
  const fit = receiptFit(Math.max(0, ...list.map((r) => r.items.length)));

  const backHref = `/admin/orders${deptCode || q ? `?${new URLSearchParams({
    ...(deptCode ? { dept: deptCode } : {}),
    ...(q ? { q } : {}),
  })}` : ""}`;

  return (
    <div className="receipt-batch mx-auto max-w-2xl px-4 py-6">
      <div className="no-print mb-4 space-y-2 rounded-xl border border-slate-200 bg-white p-3">
        <div className="flex flex-wrap items-center gap-2">
          <Link href={backHref} className="btn-ghost btn-sm">กลับ</Link>
          <span className="text-sm font-semibold text-slate-800">
            {dept ? `${levelShort(dept.level_name)} ${dept.name_th}` : "ทุกแผนกวิชา"}
          </span>
          <span className="text-sm text-slate-600">
            · ใบเสร็จ {list.length.toLocaleString("th-TH")} ใบ · รวม {baht(total)} บาท
          </span>
        </div>
        <p className="text-sm text-slate-500">
          พิมพ์ทีเดียวได้ทั้งแผนก ระบบขึ้นหน้าใหม่ให้ทุกใบ (1 ใบ = 1 แผ่น)
        </p>
      </div>

      {list.length > 0 && (
        <style>{`@media print { html { font-size: ${(16 * fit).toFixed(2)}px !important; } }`}</style>
      )}

      {list.length === 0 ? (
        <div className="rounded-xl border-2 border-amber-300 bg-amber-50 p-4 text-amber-900">
          ยังไม่มีใบเสร็จในแผนกนี้ (ต้องมีผู้ชำระเงินและออกใบเสร็จแล้วอย่างน้อย 1 คน)
        </div>
      ) : (
        <div className="space-y-6">
          {list.map((r, idx) => (
            <ReceiptSheet
              key={r.order_id}
              o={{
                order_no: r.order_no,
                total_amount: r.total_amount,
                full_name: r.full_name,
                applicant_code: r.applicant_code,
                dept_name: r.dept_name,
                level_name: r.level_name,
                pickup_date: r.pickup_date,
                payment_method: r.payment_method,
                cash_received: r.cash_received,
                cash_change: r.cash_change,
              }}
              items={r.items}
              r={{ receipt_no: r.receipt_no, issued_at: r.issued_at, amount: r.amount, issued_by_name: r.issued_by_name }}
              pageBreak={idx < list.length - 1}
              emitFitStyle={false}
            />
          ))}
        </div>
      )}

      {list.length > 0 && <PrintButton backHref={backHref} />}
    </div>
  );
}
