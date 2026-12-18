import Link from "next/link";
import { departments, outstandingItems } from "@/lib/staff-data";
import { levelShort } from "@/lib/level";
import PrintButton from "@/app/o/[orderNo]/receipt/print-button";

/** ใบเตรียมของสำหรับพิมพ์ — สรุปว่าต้องเตรียมอะไร ไซซ์ไหน กี่ชิ้น */
export default async function PreparePrint({ searchParams }: PageProps<"/admin/orders/prepare">) {
  const sp = await searchParams;
  const depts = await departments();
  const deptCode = typeof sp.dept === "string" ? sp.dept : "";
  const dept = depts.find((d) => d.code === deptCode || String(d.id) === deptCode);
  const partialOnly = sp.status === "PARTIAL";

  const rows = await outstandingItems({ partialOnly, departmentId: dept?.id ?? null });
  const totalQty = rows.reduce((n, x) => n + x.qty, 0);
  const today = new Date().toLocaleDateString("th-TH", { dateStyle: "long" });

  const backHref = `/admin/orders${deptCode || sp.status ? `?${new URLSearchParams({
    ...(deptCode ? { dept: deptCode } : {}),
    ...(typeof sp.status === "string" && sp.status ? { status: sp.status } : {}),
  })}` : ""}`;

  return (
    <div className="print-report mx-auto max-w-[900px] px-2 py-4">
      <div className="no-print mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3">
        <Link href={backHref} className="btn-ghost btn-sm">กลับ</Link>
        <span className="text-sm text-slate-500">
          {rows.length.toLocaleString("th-TH")} รายการ · รวม {totalQty.toLocaleString("th-TH")} ชิ้น
        </span>
      </div>

      <div className="mb-3 text-center">
        <div className="text-lg font-bold text-slate-900">วิทยาลัยเทคนิคสุราษฎร์ธานี</div>
        <div className="text-sm text-slate-600">กิจกรรมส่งเสริมสหการ</div>
        <div className="mt-1 text-base font-bold text-slate-900">
          {partialOnly ? "ใบของที่ยังค้างจ่าย" : "ใบเตรียมของ (ใบสั่งจองที่ชำระเงินแล้ว)"}
        </div>
        <div className="text-xs text-slate-500">
          {dept ? `${levelShort(dept.level_name)} ${dept.name_th}` : "ทุกแผนกวิชา"} · พิมพ์เมื่อ {today}
        </div>
      </div>

      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-y-2 border-slate-800 text-left">
            <th className="w-8 py-1 text-right">ที่</th>
            <th className="py-1 pl-2">รายการ</th>
            <th className="py-1">ไซซ์ / เบอร์</th>
            <th className="py-1 text-right">ต้องเตรียม</th>
            <th className="py-1 text-right">จำนวนคน</th>
            <th className="w-24 py-1 text-center">เตรียมแล้ว</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((x, i) => (
            <tr key={`${x.product_name}|${x.size_label}`} className="border-b border-slate-300">
              <td className="tnum py-1 text-right text-slate-500">{i + 1}</td>
              <td className="py-1 pl-2">{x.product_name}</td>
              <td className="py-1 font-semibold">{x.size_label ?? "—"}</td>
              <td className="tnum py-1 text-right font-bold">{x.qty}</td>
              <td className="tnum py-1 text-right text-slate-600">{x.orders}</td>
              <td className="py-1"></td>
            </tr>
          ))}
          {!rows.length && (
            <tr><td className="py-3 text-center text-slate-500" colSpan={6}>ไม่มีของที่ต้องเตรียม</td></tr>
          )}
        </tbody>
        <tfoot>
          <tr className="border-t-2 border-slate-800 font-bold">
            <td className="py-2" colSpan={3}>รวมทั้งสิ้น</td>
            <td className="tnum py-2 text-right">{totalQty}</td>
            <td className="py-2" colSpan={2}></td>
          </tr>
        </tfoot>
      </table>

      <div className="mt-8 flex justify-end text-xs">
        <div className="space-y-1 text-center leading-relaxed">
          <div>ลงชื่อ ...........................................</div>
          <div>(...........................................)</div>
          <div>ผู้เตรียมของ</div>
        </div>
      </div>

      <PrintButton backHref={backHref} />
    </div>
  );
}
