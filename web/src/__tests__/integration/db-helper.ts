import { pool, query } from "@/lib/db";

/** ล้างเฉพาะตาราง transaction ใน srtc_test เพื่อให้แต่ละเทสเริ่มจากฐานข้อมูลจริงที่สะอาด */
export async function resetTestData() {
  await pool.query(`
    TRUNCATE TABLE
      pickup_item,
      pickup,
      receipt,
      payment,
      cash_session,
      order_status_history,
      order_item,
      "order",
      upload_file,
      auth_session,
      login_attempt,
      audit_log,
      notification,
      doc_counter
    RESTART IDENTITY CASCADE
  `);
  await pool.query(`UPDATE applicant SET phone = NULL, phone_bound_at = NULL WHERE phone_bound_at IS NOT NULL`);
}

export async function getSeededApplicants(limit = 2) {
  return query<{ id: number; applicant_code: string; full_name: string; department_id: number }>(
    `SELECT a.id::int, a.applicant_code, a.full_name, a.department_id::int
       FROM applicant a
       JOIN catalog_department cd ON cd.department_id = a.department_id
       JOIN catalog c ON c.id = cd.catalog_id AND c.academic_year_id = a.academic_year_id AND c.is_active
      WHERE a.is_active
      ORDER BY a.id
      LIMIT $1`,
    [limit],
  );
}
