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
      <h1 className="text-2xl font-bold text-blue-900">ใบสั่งจองรายแผนก ({rows.length} ใบ)</h1>
      <div className="card overflow-x-auto p-0">
        <table className="w-full text-left text-base">
          <thead className="bg-slate-100">
            <tr><th className="p-3">รหัส</th><th className="p-3">ชื่อใบสั่งจอง</th><th className="p-3">แผนกที่ใช้</th><th className="p-3 text-right">รายการ</th><th className="p-3"></th></tr>
          </thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.id} className="border-t border-slate-200">
                <td className="p-3 font-mono text-sm">{c.code}</td>
                <td className="p-3 font-semibold">{c.name_th}{c.note && <div className="text-sm font-normal text-slate-500">{c.note}</div>}</td>
                <td className="p-3">{c.depts}</td>
                <td className="p-3 text-right">{c.items}</td>
                <td className="p-3"><Link href={`/admin/catalogs/${c.id}`} className="btn-ghost btn-sm">แก้ไขรายการ/ราคา</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
