import Link from "next/link";
import { query } from "@/lib/db";

export default async function AdminCatalogs() {
  const rows = await query<{ id: number; code: string; name_th: string; items: number; depts: string | null; note: string | null }>(
    `SELECT c.id, c.code, c.name_th, c.note,
            (SELECT count(*) FROM catalog_item WHERE catalog_id=c.id AND is_active)::int AS items,
            (SELECT string_agg(d.code || ' ' || d.name_th, ', ' ORDER BY d.code)
               FROM catalog_department cd JOIN department d ON d.id=cd.department_id
              WHERE cd.catalog_id=c.id) AS depts
       FROM catalog c
       JOIN academic_year ay ON ay.id=c.academic_year_id AND ay.is_active
      ORDER BY c.code`,
  );
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-blue-950">
        ใบสั่งจองรายแผนก{" "}
        <span className="tnum ml-1 inline-flex items-center rounded-full bg-blue-100 px-3 py-0.5 text-lg font-bold text-blue-900">
          {rows.length} ใบ
        </span>
      </h1>
      <div className="table-shell overflow-x-auto">
        <table className="w-full text-left text-base">
          <thead className="table-head">
            <tr>
              <th className="p-3.5">รหัส</th>
              <th className="p-3.5">ชื่อใบสั่งจอง</th>
              <th className="p-3.5">แผนกที่ใช้</th>
              <th className="p-3.5 text-right">จำนวนรายการ</th>
              <th className="p-3.5"></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.id} className="table-row">
                <td className="tnum p-3.5 font-mono text-sm font-semibold text-slate-600">{c.code}</td>
                <td className="p-3.5 font-bold text-slate-900">
                  {c.name_th}
                  {c.note && <div className="mt-0.5 text-sm font-normal text-slate-500">{c.note}</div>}
                </td>
                <td className="p-3.5 text-slate-700">{c.depts}</td>
                <td className="tnum p-3.5 text-right font-semibold">{c.items}</td>
                <td className="p-3.5 text-right">
                  <Link href={`/admin/catalogs/${c.id}`} className="btn-ghost btn-sm">แก้ไขรายการ / ราคา</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
