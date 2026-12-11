import "server-only";
import { unlink } from "node:fs/promises";
import path from "node:path";
import { tx, one } from "./db";
import { UPLOAD_DIR } from "./files";
import type { ApplicantRow } from "./xlsx";

export type ImportResult = {
  yearBe: number;
  fileRows: number;
  duplicatesInFile: number;
  inserted: number;
  updated: number;
  noDepartment: string[];
};

/**
 * นำเข้า/อัปเดตรายชื่อผู้สมัครเข้าปีการศึกษาที่เปิดใช้งาน (รหัสซ้ำ = อัปเดตชื่อ/แผนก, ไม่แตะเบอร์โทร)
 * แผนก/ระดับ อ่านจาก 5 หลักแรกของรหัสผู้สมัคร (ตรงกับ department.code)
 */
export async function importApplicants(
  rows: ApplicantRow[],
  opts: { fileName: string; round: string | null; staffId: number },
): Promise<ImportResult> {
  // รหัสซ้ำในไฟล์: ใช้แถวสุดท้าย
  const byCode = new Map<string, ApplicantRow>();
  for (const r of rows) byCode.set(r.code, r);
  const uniq = [...byCode.values()];

  return tx(async (c) => {
    const { rows: yr } = await c.query<{ id: number; year_be: number }>(
      `SELECT id, year_be FROM academic_year WHERE is_active ORDER BY year_be DESC LIMIT 1`,
    );
    if (!yr[0]) throw new Error("ยังไม่ได้ตั้งปีการศึกษาที่เปิดใช้งาน");
    const year = yr[0];

    const { rows: res } = await c.query<{ inserted: boolean; code: string; has_dept: boolean }>(
      `INSERT INTO applicant (academic_year_id, applicant_code, full_name, department_id, level_id, round_name, note)
       SELECT $1, t.code, t.name, d.id, d.level_id, $5, t.note
         FROM unnest($2::text[], $3::text[], $4::text[]) AS t(code, name, note)
         LEFT JOIN department d ON d.code = left(t.code, 5)
       ON CONFLICT (academic_year_id, applicant_code) DO UPDATE
          SET full_name = EXCLUDED.full_name,
              department_id = EXCLUDED.department_id,
              level_id = EXCLUDED.level_id,
              round_name = COALESCE(EXCLUDED.round_name, applicant.round_name),
              note = EXCLUDED.note,
              is_active = true
       RETURNING (xmax = 0) AS inserted, applicant_code AS code, department_id IS NOT NULL AS has_dept`,
      [year.id, uniq.map((r) => r.code), uniq.map((r) => r.name), uniq.map((r) => r.note), opts.round],
    );

    const inserted = res.filter((r) => r.inserted).length;
    const noDepartment = res.filter((r) => !r.has_dept).map((r) => r.code);
    await c.query(
      `INSERT INTO applicant_import
         (academic_year_id, file_name, row_total, row_inserted, row_updated, row_error, error_detail, imported_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        year.id,
        opts.fileName,
        rows.length,
        inserted,
        res.length - inserted,
        noDepartment.length,
        JSON.stringify({ duplicates_in_file: rows.length - uniq.length, no_department: noDepartment.slice(0, 200) }),
        opts.staffId,
      ],
    );
    return {
      yearBe: year.year_be,
      fileRows: rows.length,
      duplicatesInFile: rows.length - uniq.length,
      inserted,
      updated: res.length - inserted,
      noDepartment,
    };
  });
}

export type ResetCounts = { applicants: number; orders: number; payments: number; files: number };

/** ตัวเลขที่จะถูกลบ (ใช้แสดงก่อนยืนยัน) */
export async function resetPreview(): Promise<ResetCounts> {
  const r = await one<ResetCounts>(
    `SELECT (SELECT count(*) FROM applicant)::int AS applicants,
            (SELECT count(*) FROM "order")::int AS orders,
            (SELECT count(*) FROM payment)::int AS payments,
            (SELECT count(*) FROM upload_file f
              WHERE EXISTS (SELECT 1 FROM payment p WHERE p.slip_file_id = f.id)
                 OR EXISTS (SELECT 1 FROM receipt r WHERE r.pdf_file_id = f.id))::int AS files`,
  );
  return r ?? { applicants: 0, orders: 0, payments: 0, files: 0 };
}

/**
 * ลบข้อมูลนักเรียนและการสั่งจองทั้งหมด: ใบสั่งจอง/ชำระเงิน/ใบเสร็จ/รับของ/เงินสดรายวัน/สลิป/รายชื่อผู้สมัคร
 * และเริ่มเลขที่ใบสั่งจอง/ใบเสร็จใหม่ — คงไว้: สินค้า ไซซ์ ราคา ใบสั่งจองรายแผนก แผนก ผู้ใช้เจ้าหน้าที่ ตั้งค่า และบันทึก audit
 */
export async function resetAllData(): Promise<ResetCounts> {
  const { counts, keys } = await tx(async (c) => {
    const { rows: files } = await c.query<{ id: string; storage_key: string }>(
      `SELECT f.id, f.storage_key FROM upload_file f
        WHERE EXISTS (SELECT 1 FROM payment p WHERE p.slip_file_id = f.id)
           OR EXISTS (SELECT 1 FROM receipt r WHERE r.pdf_file_id = f.id)`,
    );
    const { rows: pc } = await c.query<{ n: number }>(`SELECT count(*)::int AS n FROM payment`);
    await c.query(`UPDATE audit_log SET applicant_id = NULL WHERE applicant_id IS NOT NULL`);
    const orders = await c.query(`DELETE FROM "order"`); // ลบต่อเนื่อง: รายการ ชำระเงิน ใบเสร็จ รับของ แจ้งเตือน ประวัติ
    await c.query(`DELETE FROM cash_session`);
    if (files.length) await c.query(`DELETE FROM upload_file WHERE id = ANY($1::uuid[])`, [files.map((f) => f.id)]);
    const apps = await c.query(`DELETE FROM applicant`); // ลบต่อเนื่อง: session ผู้สมัคร ประวัติย้ายแผนก
    await c.query(`DELETE FROM applicant_import`);
    await c.query(`DELETE FROM login_attempt WHERE applicant_code IS NOT NULL`);
    await c.query(`DELETE FROM doc_counter WHERE doc_type IN ('ORDER', 'RECEIPT')`);
    return {
      counts: { applicants: apps.rowCount ?? 0, orders: orders.rowCount ?? 0, payments: pc[0]?.n ?? 0, files: files.length },
      keys: files.map((f) => f.storage_key),
    };
  });
  // ลบไฟล์จริงหลัง commit แล้ว (ถ้าลบไม่ได้ก็ข้าม — ข้อมูลในฐานข้อมูลลบไปแล้ว)
  await Promise.all(keys.map((k) => unlink(path.join(UPLOAD_DIR, k)).catch(() => undefined)));
  return counts;
}
