import { Pool } from "pg";

const TEST_DB_URL =
  process.env.TEST_DATABASE_URL ??
  "postgres://srtc:srtc_dev_password@localhost:5432/srtc_test";

export const e2ePool = new Pool({
  connectionString: TEST_DB_URL,
  options: "-c search_path=srtc,public",
  allowExitOnIdle: true,
});

export async function resetE2EDb() {
  await e2ePool.query(`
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
  await e2ePool.query(`UPDATE applicant SET phone = NULL, phone_bound_at = NULL WHERE phone_bound_at IS NOT NULL`);
}

export async function getSeededApplicants(limit = 2) {
  const { rows } = await e2ePool.query<{
    id: number;
    applicant_code: string;
    full_name: string;
  }>(
    `SELECT a.id::int, a.applicant_code, a.full_name
       FROM applicant a
       JOIN catalog_department cd ON cd.department_id = a.department_id
       JOIN catalog c ON c.id = cd.catalog_id AND c.academic_year_id = a.academic_year_id AND c.is_active
      WHERE a.is_active
      ORDER BY a.id
      LIMIT $1`,
    [limit],
  );
  if (rows.length < limit) throw new Error(`Expected at least ${limit} seeded applicants in srtc_test`);
  return rows;
}

export async function getSeededApplicant() {
  const [first] = await getSeededApplicants(1);
  return first;
}

/** 1x1 transparent PNG buffer for realistic slip uploads */
export const SAMPLE_PNG_BUFFER = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  "base64",
);
