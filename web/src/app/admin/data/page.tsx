import { query } from "@/lib/db";
import { resetPreview } from "@/lib/applicant-admin";
import { thaiDateTime } from "@/lib/db";
import ImportForm from "./import-form";
import ResetForm from "./reset-form";

export default async function AdminDataPage() {
  const [counts, imports, year] = await Promise.all([
    resetPreview(),
    query<{ file_name: string; row_inserted: number; row_updated: number; row_error: number; imported_at: string; by: string | null }>(
      `SELECT i.file_name, i.row_inserted, i.row_updated, i.row_error, i.imported_at, s.full_name AS by
         FROM applicant_import i LEFT JOIN staff_user s ON s.id = i.imported_by
        ORDER BY i.imported_at DESC LIMIT 5`,
    ),
    query<{ year_be: number }>(`SELECT year_be FROM academic_year WHERE is_active ORDER BY year_be DESC LIMIT 1`),
  ]);

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">รีเซ็ต / นำเข้ารายชื่อนักเรียน</h1>

      <section className="card space-y-4">
        <div className="border-b border-slate-100 pb-3">
          <h2 className="text-lg font-bold text-slate-900">นำเข้ารายชื่อจากไฟล์ Excel</h2>
          <p className="mt-0.5 text-sm text-slate-600">
            ใช้ไฟล์ประกาศรายชื่อของวิทยาลัย (.xlsx) — แต่ละชีตมีคอลัมน์ <b>ลำดับ | รหัสผู้สมัคร | ชื่อ-นามสกุล | หมายเหตุ</b>{" "}
            ระบบดูแผนกจาก 5 หลักแรกของรหัสผู้สมัคร และนำเข้าปีการศึกษา{" "}
            <b className="tnum">{year[0]?.year_be ?? "—"}</b> · รหัสที่มีอยู่แล้วจะอัปเดตชื่อ/แผนกให้ (ไม่สร้างซ้ำ)
          </p>
        </div>
        <ImportForm />
        {imports.length > 0 && (
          <div className="space-y-1.5">
            <div className="text-sm font-semibold text-slate-700">นำเข้าล่าสุด</div>
            <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 text-sm">
              {imports.map((i, n) => (
                <li key={n} className="flex flex-wrap justify-between gap-x-4 gap-y-0.5 px-3 py-2">
                  <span className="min-w-0 truncate font-medium text-slate-800">{i.file_name}</span>
                  <span className="tnum text-slate-600">
                    เพิ่ม {i.row_inserted} · อัปเดต {i.row_updated}
                    {i.row_error ? <span className="text-red-700"> · ไม่พบแผนก {i.row_error}</span> : null} ·{" "}
                    {thaiDateTime(i.imported_at)} {i.by ? `· ${i.by}` : ""}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="card space-y-4 border-red-200">
        <div className="border-b border-red-100 pb-3">
          <h2 className="text-lg font-bold text-red-800">รีเซ็ตข้อมูลทั้งหมด (เริ่มรับนักเรียนรอบใหม่)</h2>
          <p className="mt-0.5 text-sm text-slate-600">
            ลบ <b>รายชื่อนักเรียน ใบสั่งจอง การชำระเงิน ใบเสร็จ การรับของ เงินสดรายวัน และไฟล์สลิป</b> ทั้งหมด
            และเริ่มเลขที่ใบสั่งจอง/ใบเสร็จใหม่ · <b>ไม่ลบ</b> สินค้า ไซซ์ ราคา ใบสั่งจองรายแผนก แผนก ผู้ใช้เจ้าหน้าที่ และการตั้งค่า
          </p>
        </div>
        <ResetForm counts={counts} />
      </section>
    </div>
  );
}
