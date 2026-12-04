import "server-only";
import { cookies, headers } from "next/headers";
import { randomBytes, createHash } from "node:crypto";
import { one, query } from "./db";

export type StaffRole = "ADMIN" | "TEACHER" | "FINANCE" | "ISSUER";

export type StaffSession = {
  staffId: number;
  username: string;
  fullName: string;
  roles: StaffRole[];
};

export type ApplicantSession = {
  applicantId: number;
  applicantCode: string;
  fullName: string;
  departmentId: number | null;
  departmentName: string | null;
  levelName: string | null;
};

const STAFF_COOKIE = "srtc_staff";
const APPLICANT_COOKIE = "srtc_app";
const DAY = 60 * 60 * 24;

const hash = (t: string) => createHash("sha256").update(t).digest("hex");

async function clientInfo() {
  const h = await headers();
  return {
    ip: (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || null,
    ua: h.get("user-agent") ?? null,
  };
}

/* ------------------------------------------------------------------ เจ้าหน้าที่ */
export async function staffLogin(username: string, password: string) {
  const row = await one<{ id: number; username: string; full_name: string }>(
    `SELECT id, username, full_name FROM staff_user
      WHERE username = $1 AND is_active AND password_hash = crypt($2, password_hash)`,
    [username.trim(), password],
  );
  const { ip, ua } = await clientInfo();
  await query(`INSERT INTO login_attempt (username, ip, success) VALUES ($1,$2,$3)`, [
    username.trim(),
    ip,
    !!row,
  ]);
  if (!row) return null;

  const token = randomBytes(32).toString("hex");
  await query(
    `INSERT INTO auth_session (actor, staff_id, token_hash, ip, user_agent, expires_at)
     VALUES ('STAFF', $1, $2, $3, $4, now() + interval '12 hours')`,
    [row.id, hash(token), ip, ua],
  );
  await query(`UPDATE staff_user SET last_login_at = now() WHERE id = $1`, [row.id]);
  const jar = await cookies();
  jar.set(STAFF_COOKIE, token, { httpOnly: true, sameSite: "lax", path: "/", maxAge: DAY });
  return row;
}

export async function getStaff(): Promise<StaffSession | null> {
  const jar = await cookies();
  const token = jar.get(STAFF_COOKIE)?.value;
  if (!token) return null;
  const row = await one<{ id: number; username: string; full_name: string; roles: StaffRole[] }>(
    `SELECT s.id, s.username, s.full_name,
            COALESCE(array_agg(r.role::text) FILTER (WHERE r.role IS NOT NULL), '{}')::text[] AS roles
       FROM auth_session a
       JOIN staff_user s ON s.id = a.staff_id AND s.is_active
       LEFT JOIN staff_user_role r ON r.staff_id = s.id
      WHERE a.token_hash = $1 AND a.revoked_at IS NULL AND a.expires_at > now()
      GROUP BY s.id`,
    [hash(token)],
  );
  if (!row) return null;
  return { staffId: row.id, username: row.username, fullName: row.full_name, roles: row.roles };
}

export async function requireStaff(roles?: StaffRole[]): Promise<StaffSession> {
  const s = await getStaff();
  if (!s) throw new Error("UNAUTHENTICATED");
  if (roles && !roles.some((r) => s.roles.includes(r))) throw new Error("FORBIDDEN");
  return s;
}

export const isAdmin = (s: StaffSession | null) => !!s?.roles.includes("ADMIN");

export async function staffLogout() {
  const jar = await cookies();
  const token = jar.get(STAFF_COOKIE)?.value;
  if (token) await query(`UPDATE auth_session SET revoked_at = now() WHERE token_hash = $1`, [hash(token)]);
  jar.delete(STAFF_COOKIE);
}

/* ------------------------------------------------------- นักเรียน / ผู้ปกครอง */
export async function applicantLogin(code: string, phone?: string) {
  const c = code.trim();
  const row = await one<{
    id: number;
    applicant_code: string;
    full_name: string;
    department_id: number | null;
    dept_name: string | null;
    level_name: string | null;
    phone: string | null;
  }>(
    `SELECT a.id, a.applicant_code, a.full_name, a.department_id, a.phone,
            d.name_th AS dept_name, l.name_th AS level_name
       FROM applicant a
       LEFT JOIN department d ON d.id = a.department_id
       LEFT JOIN education_level l ON l.id = a.level_id
       JOIN academic_year ay ON ay.id = a.academic_year_id AND ay.is_active
      WHERE a.applicant_code = $1 AND a.is_active`,
    [c],
  );
  const { ip, ua } = await clientInfo();
  await query(`INSERT INTO login_attempt (applicant_code, ip, success) VALUES ($1,$2,$3)`, [c, ip, !!row]);
  if (!row) return null;

  if (phone?.trim()) {
    await query(
      `UPDATE applicant SET phone = $2, phone_bound_at = COALESCE(phone_bound_at, now()) WHERE id = $1`,
      [row.id, phone.trim()],
    );
  }

  const token = randomBytes(32).toString("hex");
  await query(
    `INSERT INTO auth_session (actor, applicant_id, token_hash, ip, user_agent, expires_at)
     VALUES ('APPLICANT', $1, $2, $3, $4, now() + interval '7 days')`,
    [row.id, hash(token), ip, ua],
  );
  const jar = await cookies();
  jar.set(APPLICANT_COOKIE, token, { httpOnly: true, sameSite: "lax", path: "/", maxAge: DAY * 7 });
  return row;
}

export async function getApplicant(): Promise<ApplicantSession | null> {
  const jar = await cookies();
  const token = jar.get(APPLICANT_COOKIE)?.value;
  if (!token) return null;
  const row = await one<{
    id: number;
    applicant_code: string;
    full_name: string;
    department_id: number | null;
    dept_name: string | null;
    level_name: string | null;
  }>(
    `SELECT a.id, a.applicant_code, a.full_name, a.department_id,
            d.name_th AS dept_name, l.name_th AS level_name
       FROM auth_session s
       JOIN applicant a ON a.id = s.applicant_id AND a.is_active
       LEFT JOIN department d ON d.id = a.department_id
       LEFT JOIN education_level l ON l.id = a.level_id
      WHERE s.token_hash = $1 AND s.revoked_at IS NULL AND s.expires_at > now()`,
    [hash(token)],
  );
  if (!row) return null;
  return {
    applicantId: row.id,
    applicantCode: row.applicant_code,
    fullName: row.full_name,
    departmentId: row.department_id,
    departmentName: row.dept_name,
    levelName: row.level_name,
  };
}

export async function applicantLogout() {
  const jar = await cookies();
  const token = jar.get(APPLICANT_COOKIE)?.value;
  if (token) await query(`UPDATE auth_session SET revoked_at = now() WHERE token_hash = $1`, [hash(token)]);
  jar.delete(APPLICANT_COOKIE);
}

export async function audit(
  action: string,
  opts: {
    staffId?: number | null;
    applicantId?: number | null;
    entity?: string;
    entityId?: string | number;
    data?: unknown;
  } = {},
) {
  const { ip } = await clientInfo();
  await query(
    `INSERT INTO audit_log (actor, staff_id, applicant_id, action, entity, entity_id, data, ip)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [
      opts.staffId ? "STAFF" : opts.applicantId ? "APPLICANT" : "SYSTEM",
      opts.staffId ?? null,
      opts.applicantId ?? null,
      action,
      opts.entity ?? null,
      opts.entityId != null ? String(opts.entityId) : null,
      opts.data ? JSON.stringify(opts.data) : null,
      ip,
    ],
  );
}
