import "server-only";
import { spawn } from "node:child_process";
import { Client } from "pg";
import { LIVE_DB_URL, TEST_DB_URL, pool } from "./db";

function dbNameOf(url: string) {
  try {
    return new URL(url).pathname.replace(/^\//, "");
  } catch {
    return url.split("/").pop() ?? "";
  }
}
function adminUrlOf(url: string) {
  const u = new URL(url);
  u.pathname = "/postgres";
  return u.toString();
}

export const TEST_DB_NAME = dbNameOf(TEST_DB_URL);
export const LIVE_DB_NAME = dbNameOf(LIVE_DB_URL);

/** ฐานข้อมูลทดสอบมีอยู่แล้วหรือยัง + มีข้อมูลเท่าไหร่ */
export async function testDbStatus() {
  const admin = new Client({ connectionString: adminUrlOf(LIVE_DB_URL) });
  try {
    await admin.connect();
    const { rows } = await admin.query(`SELECT 1 FROM pg_database WHERE datname = $1`, [TEST_DB_NAME]);
    if (!rows.length) return { exists: false as const };
  } catch {
    return { exists: false as const, error: "ต่อฐานข้อมูลไม่ได้" };
  } finally {
    await admin.end().catch(() => {});
  }

  const c = new Client({ connectionString: TEST_DB_URL, options: "-c search_path=srtc,public" });
  try {
    await c.connect();
    const { rows } = await c.query(
      `SELECT (SELECT count(*) FROM srtc."order")::int AS orders,
              (SELECT count(*) FROM srtc.applicant)::int AS applicants,
              (SELECT max(created_at) FROM srtc."order") AS last_order`,
    );
    return { exists: true as const, ...rows[0] };
  } catch {
    return { exists: true as const, orders: 0, applicants: 0, last_order: null, error: "ฐานข้อมูลทดสอบยังไม่มีตาราง" };
  } finally {
    await c.end().catch(() => {});
  }
}

function run(cmd: string, args: string[], opts: { input?: string; env?: NodeJS.ProcessEnv } = {}) {
  return new Promise<{ ok: boolean; out: string }>((resolve) => {
    const child = spawn(cmd, args, { env: { ...process.env, ...opts.env } });
    let out = "";
    child.stdout.on("data", (d) => (out += d.toString()));
    child.stderr.on("data", (d) => (out += d.toString()));
    child.on("error", (e) => resolve({ ok: false, out: `${cmd}: ${e.message}` }));
    child.on("close", (code) => resolve({ ok: code === 0, out }));
    child.stdin.on("error", () => {}); // ปลายทางปิดก่อน อย่าให้ EPIPE ล้มทั้งโปรเซส
    if (opts.input !== undefined) {
      child.stdin.write(opts.input, () => child.stdin.end());
    } else {
      child.stdin.end();
    }
  });
}

/**
 * สร้างฐานข้อมูลทดสอบใหม่จากข้อมูลจริง (โครงสร้าง + รายชื่อ + สินค้า ครบ)
 * แล้วล้างเฉพาะ "ข้อมูลที่เกิดจากการใช้งาน" ออก เพื่อให้เริ่มทดสอบจากศูนย์
 * ข้อมูลจริงถูกอ่านอย่างเดียว ไม่ถูกแก้ไขใด ๆ
 */
export async function rebuildTestDb() {
  const admin = new Client({ connectionString: adminUrlOf(LIVE_DB_URL) });
  await admin.connect();
  try {
    // ตัดการเชื่อมต่อค้างของฐานข้อมูลทดสอบ แล้วสร้างใหม่
    await admin.query(
      `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()`,
      [TEST_DB_NAME],
    );
    await admin.query(`DROP DATABASE IF EXISTS "${TEST_DB_NAME}"`);
    await admin.query(`CREATE DATABASE "${TEST_DB_NAME}"`);
  } finally {
    await admin.end().catch(() => {});
  }

  const dump = await run("pg_dump", ["--no-owner", "--no-privileges", LIVE_DB_URL]);
  if (!dump.ok) throw new Error(`คัดลอกโครงสร้างไม่สำเร็จ: ${dump.out.slice(0, 300)}`);

  // pg_dump รุ่นใหม่กว่าเซิร์ฟเวอร์จะใส่พารามิเตอร์ที่เซิร์ฟเวอร์ไม่รู้จัก ตัดบรรทัดพวกนี้ออก
  const sql = dump.out.replace(/^SET (transaction_timeout|idle_session_timeout)\b.*$/gm, "");
  const load = await run("psql", ["--quiet", "--set", "ON_ERROR_STOP=on", TEST_DB_URL], { input: sql });
  if (!load.ok) throw new Error(`สร้างฐานข้อมูลทดสอบไม่สำเร็จ: ${load.out.slice(0, 300)}`);

  await clearTestActivity();
  return TEST_DB_NAME;
}

/** ล้างเฉพาะรายการที่เกิดจากการใช้งานในฐานข้อมูลทดสอบ (เก็บรายชื่อ/สินค้า/ใบสั่งจองรายแผนกไว้) */
export async function clearTestActivity() {
  const c = new Client({ connectionString: TEST_DB_URL, options: "-c search_path=srtc,public" });
  await c.connect();
  try {
    await c.query(`
      BEGIN;
      DELETE FROM srtc.pickup_item;
      DELETE FROM srtc.pickup;
      DELETE FROM srtc.receipt;
      DELETE FROM srtc.payment;
      DELETE FROM srtc.order_item;
      DELETE FROM srtc.order_status_history;
      DELETE FROM srtc."order";
      DELETE FROM srtc.cash_session;
      DELETE FROM srtc.notification;
      DELETE FROM srtc.upload_file;
      DELETE FROM srtc.audit_log;
      DELETE FROM srtc.login_attempt;
      DELETE FROM srtc.auth_session;
      UPDATE srtc.doc_counter SET last_number = 0;
      UPDATE srtc.applicant SET phone = NULL, phone_bound_at = NULL;
      COMMIT;
    `);
  } finally {
    await c.end().catch(() => {});
  }
}

/** เปลี่ยนโหมด (เก็บไว้ในฐานข้อมูลจริงเสมอ) */
export async function setMode(test: boolean) {
  await pool.query(
    `INSERT INTO app_setting (key, value, updated_at) VALUES ('mode', $1::jsonb, now())
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
    [JSON.stringify({ test })],
  );
}
