import Link from "next/link";
import { applicantPage, departments, orderItemsByApplicant } from "@/lib/staff-data";
import { baht } from "@/lib/db";
import { STATUS_LABEL } from "@/components/ui";
import { levelShort } from "@/lib/level";
import PrintButton from "@/app/o/[orderNo]/receipt/print-button";

const STATUS_FILTER_LABEL: Record<string, string> = {
  "": "ทุกสถานะ",
  PENDING_PAYMENT: "รอชำระ",
  SLIP_REVIEW: "รอตรวจสลิป",
  PAID: "ชำระแล้ว รอรับของ",
  PARTIAL: "จ่ายของไม่ครบ",
  PICKED_UP: "รับของแล้ว",
  NONE: "ยังไม่สั่งจอง",
};

export default async function PrintDepartmentList({ searchParams }: PageProps<"/admin/orders/print">) {
  const sp = await searchParams;
  const depts = await departments();
  const deptCode = typeof sp.dept === "string" ? sp.dept : "";
  const dept = depts.find((d) => d.code === deptCode || String(d.id) === deptCode);
  const q = typeof sp.q === "string" && sp.q.trim() ? sp.q.trim() : null;
  const status = typeof sp.status === "string" ? sp.status : "";
  const withItems = sp.items === "1";

  const data = await applicantPage({
    departmentId: dept?.id ?? null,
    q,
    status: status || null,
    page: 1,
    pageSize: 5000,
  });

  const itemRows = withItems ? await orderItemsByApplicant(dept?.id ?? null, q) : [];
  const itemsOf = new Map<number, string[]>();
  for (const r of itemRows) {
    const list = itemsOf.get(r.applicant_id) ?? [];
    list.push(`${r.product_name}${r.size_label ? ` (${r.size_label})` : ""} ×${r.qty}`);
    itemsOf.set(r.applicant_id, list);
  }

  const rows = data.rows;
  const paid = rows.filter((r) => r.is_paid).length;
  const revenue = rows.reduce((s, r) => s + (r.is_paid ? Number(r.total_amount ?? 0) : 0), 0);
  const today = new Date().toLocaleDateString("th-TH", { dateStyle: "long" });

  const backHref = `/admin/orders${deptCode || q || status ? `?${new URLSearchParams({
    ...(deptCode ? { dept: deptCode } : {}),
    ...(q ? { q } : {}),
    ...(status ? { status } : {}),
  })}` : ""}`;

  const toggleItemsHref = `/admin/orders/print?${new URLSearchParams({
    ...(deptCode ? { dept: deptCode } : {}),
    ...(q ? { q } : {}),
    ...(status ? { status } : {}),
    ...(withItems ? {} : { items: "1" }),
  })}`;

  return (
    <div className="print-report mx-auto max-w-[1000px] px-2 py-4">
      <div className="no-print mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3">
        <Link href={backHref} className="btn-ghost btn-sm">กลับ</Link>
        <Link href={toggleItemsHref} className="btn-ghost btn-sm">
          {withItems ? "ซ่อนรายการที่สั่ง" : "แสดงรายการที่สั่ง"}
        </Link>
        <span className="text-sm text-slate-500">
          {rows.length.toLocaleString("th-TH")} รายชื่อ · พิมพ์ได้เลย หรือบันทึกเป็น PDF
        </span>
      </div>

      {/* หัวกระดาษ — ซ้ำทุกหน้าเมื่อพิมพ์ไม่ได้ จึงใส่ไว้บนสุดครั้งเดียว */}
      <div className="mb-3 text-center">
        <div className="text-lg font-bold text-slate-900">วิทยาลัยเทคนิคสุราษฎร์ธานี</div>
        <div className="text-sm text-slate-600">กิจกรรมส่งเสริมสหการ · รายชื่อการสั่งจองเครื่องแบบและอุปกรณ์</div>
        <div className="mt-1 text-base font-bold text-slate-900">
          {dept ? `${levelShort(dept.level_name)} ${dept.name_th}` : "ทุกแผนกวิชา"}
          {status ? ` · ${STATUS_FILTER_LABEL[status] ?? status}` : ""}
        </div>
        <div className="text-xs text-slate-500">
          {q ? `คำค้น "${q}" · ` : ""}พิมพ์เมื่อ {today} · รวม {rows.length.toLocaleString("th-TH")} คน
          {" · "}ชำระแล้ว {paid} คน · ยอดเงิน {baht(revenue)} บาท
        </div>
      </div>

      <table className="w-full border-collapse text-xs">
        <thead>
          <tr className="border-y-2 border-slate-800 text-left">
            <th className="w-8 py-1 text-right">ที่</th>
            <th className="py-1 pl-2">ชื่อ-นามสกุล</th>
            <th className="py-1">รหัสผู้สมัคร</th>
            {!dept && <th className="py-1">แผนกวิชา</th>}
            <th className="py-1">เลขที่ใบสั่งจอง</th>
            <th className="py-1">สถานะ</th>
            <th className="py-1 text-right">ยอดเงิน</th>
            {withItems && <th className="py-1 pl-2">รายการที่สั่ง</th>}
            <th className="w-28 py-1 text-center">ลงชื่อรับของ</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, idx) => (
            <tr key={r.applicant_id} className="border-b border-slate-300 align-top">
              <td className="tnum py-1 text-right text-slate-500">{idx + 1}</td>
              <td className="py-1 pl-2 font-semibold text-slate-900">
                {!r.is_paid && <span className="mr-0.5 font-bold text-red-600">*</span>}
                {r.full_name}
              </td>
              <td className="tnum py-1">{r.applicant_code}</td>
              {!dept && <td className="py-1">{r.dept_name ?? "-"}</td>}
              <td className="tnum py-1">{r.order_no ?? "-"}</td>
              <td className="py-1">{r.status ? (STATUS_LABEL[r.status] ?? r.status) : "ยังไม่สั่งจอง"}</td>
              <td className="tnum py-1 text-right">{r.total_amount ? baht(r.total_amount) : "-"}</td>
              {withItems && (
                <td className="py-1 pl-2 text-slate-700">{itemsOf.get(r.applicant_id)?.join(", ") ?? "-"}</td>
              )}
              <td className="py-1"></td>
            </tr>
          ))}
          {!rows.length && (
            <tr><td className="py-3 text-center text-slate-500" colSpan={9}>ไม่พบรายชื่อตามเงื่อนไขนี้</td></tr>
          )}
        </tbody>
      </table>

      <div className="mt-3 text-xs text-slate-600">
        <span className="font-bold text-red-600">*</span> หน้าชื่อ = ยังไม่ชำระเงิน
      </div>

      <div className="mt-8 flex justify-end text-xs">
        <div className="space-y-1 text-center leading-relaxed">
          <div>ลงชื่อ ...........................................</div>
          <div>(...........................................)</div>
          <div>เจ้าหน้าที่งานสหการ</div>
        </div>
      </div>

      <PrintButton backHref={backHref} />
    </div>
  );
}
