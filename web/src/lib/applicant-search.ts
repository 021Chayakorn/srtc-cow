import "server-only";
import { query } from "./db";

export type ApplicantHit = {
  applicant_code: string;
  full_name: string;
  dept_name: string | null;
  level_short: string | null;
  bound: boolean;
};

const THAI_PREFIXES = ["ว่าที่ร้อยตรีหญิง", "ว่าที่ร้อยตรี", "เด็กหญิง", "เด็กชาย", "นางสาว", "นาง", "นาย", "ด.ช.", "ด.ญ.", "น.ส."];

/** ตัดคำนำหน้าออกจากคำค้น เพื่อให้พิมพ์ "นายสมชาย" หรือ "สมชาย" ก็เจอเหมือนกัน */
export function stripPrefix(q: string) {
  const s = q.replace(/\s+/g, " ").trim();
  for (const p of THAI_PREFIXES) if (s.startsWith(p)) return s.slice(p.length).trim();
  return s;
}

/**
 * ค้นหานักเรียนจากชื่อ (ขึ้นต้นด้วย) หรือรหัสผู้สมัคร (ขึ้นต้นด้วย)
 * เรียงให้ผลที่ "ขึ้นต้นตรงกับที่พิมพ์" มาก่อนเสมอ
 */
export async function searchApplicants(rawQuery: string, limit = 8): Promise<ApplicantHit[]> {
  const q = stripPrefix(rawQuery);
  if (q.length < 2) return [];
  const digits = q.replace(/\D/g, "");
  const isCode = digits.length >= 4 && digits.length === q.length;

  return query<ApplicantHit>(
    `SELECT a.applicant_code, a.full_name, d.name_th AS dept_name,
            CASE
              WHEN l.code = 'PWC'   THEN 'ปวช.'
              WHEN l.code = 'PWS'   THEN 'ปวส.'
              WHEN l.code = 'BTECH' THEN 'ทล.บ.'
            END AS level_short,
            (a.phone_bound_at IS NOT NULL) AS bound
       FROM applicant a
       LEFT JOIN department d ON d.id = a.department_id
       LEFT JOIN education_level l ON l.id = a.level_id
       JOIN academic_year ay ON ay.id = a.academic_year_id AND ay.is_active
      WHERE a.is_active
        AND ( ($2::boolean AND a.applicant_code LIKE $3 || '%')
              OR (NOT $2::boolean AND (
                    a.first_name LIKE $1 || '%'
                 OR a.last_name  LIKE $1 || '%'
                 OR a.full_name  LIKE '%' || $1 || '%'
              )) )
      ORDER BY
        CASE WHEN a.first_name LIKE $1 || '%' THEN 0
             WHEN a.last_name  LIKE $1 || '%' THEN 1
             ELSE 2 END,
        a.first_name, a.last_name
      LIMIT $4`,
    [q, isCode, digits, limit],
  );
}
