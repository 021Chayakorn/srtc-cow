import { Pool, type PoolClient, type QueryResultRow } from "pg";
import { cache } from "react";

/**
 * ระบบใช้ฐานข้อมูล 2 ชุดแยกขาดจากกัน
 * - ใช้งานจริง  : ฐานข้อมูลหลัก (เช่น srtc)
 * - โหมดทดสอบ  : ฐานข้อมูลคนละตัว (เช่น srtc_test) ข้อมูลที่กรอกตอนทดสอบ
 *                ไม่แตะข้อมูลจริงเลย ลบทิ้ง/สร้างใหม่ได้ตลอด
 * โหมดปัจจุบันเก็บไว้ในฐานข้อมูลจริงเสมอ (ตาราง app_setting คีย์ 'mode')
 */
const LIVE_URL =
  process.env.DATABASE_URL ?? "postgres://srtc:srtc_dev_password@localhost:5432/srtc";

/** ชื่อฐานข้อมูลทดสอบ = ชื่อฐานข้อมูลจริง + _test (เปลี่ยนได้ด้วย DATABASE_URL_TEST) */
export function testUrlOf(url: string) {
  try {
    const u = new URL(url);
    u.pathname = `${u.pathname.replace(/^\//, "")}_test`;
    return u.toString();
  } catch {
    return `${url}_test`;
  }
}
const TEST_URL = process.env.DATABASE_URL_TEST ?? testUrlOf(LIVE_URL);

export const LIVE_DB_URL = LIVE_URL;
export const TEST_DB_URL = TEST_URL;

const globalForPg = globalThis as unknown as { srtcPool?: Pool; srtcTestPool?: Pool };

function makePool(connectionString: string) {
  return new Pool({ connectionString, max: 10, options: "-c search_path=srtc,public" });
}

/** ฐานข้อมูลจริง — ใช้อ่าน/เขียนค่าตั้งค่าโหมดเสมอ */
export const pool = globalForPg.srtcPool ?? makePool(LIVE_URL);
if (!globalForPg.srtcPool) globalForPg.srtcPool = pool;

/** ฐานข้อมูลทดสอบ (สร้างเมื่อเรียกใช้ครั้งแรก) */
export function testPool() {
  if (!globalForPg.srtcTestPool) globalForPg.srtcTestPool = makePool(TEST_URL);
  return globalForPg.srtcTestPool;
}

/** โหมดปัจจุบัน — อ่านจากฐานข้อมูลจริง และจำไว้ตลอด 1 request */
export const isTestMode = cache(async (): Promise<boolean> => {
  try {
    const r = await pool.query<{ value: { test?: boolean } }>(
      `SELECT value FROM app_setting WHERE key = 'mode'`,
    );
    return r.rows[0]?.value?.test === true;
  } catch {
    return false; // อ่านค่าไม่ได้ให้ถือว่าใช้งานจริงไว้ก่อน ปลอดภัยกว่า
  }
});

/** พูลที่ต้องใช้ตามโหมดปัจจุบัน */
export async function currentPool(): Promise<Pool> {
  return (await isTestMode()) ? testPool() : pool;
}

/** คิวรีฐานข้อมูลหลักเสมอ ไม่สนโหมดทดสอบ — ใช้กับบัญชี/เซสชันเจ้าหน้าที่ */
export async function liveQuery<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  const r = await pool.query<T>(text, params);
  return r.rows;
}

export async function liveOne<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = [],
): Promise<T | null> {
  return (await liveQuery<T>(text, params))[0] ?? null;
}

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  const p = await currentPool();
  const res = await p.query<T>(text, params);
  return res.rows;
}

export async function one<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = [],
): Promise<T | null> {
  const rows = await query<T>(text, params);
  return rows[0] ?? null;
}

/** รันหลายคำสั่งใน transaction เดียว (ฐานข้อมูลตามโหมดปัจจุบัน) */
export async function tx<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
  const p = await currentPool();
  const client = await p.connect();
  try {
    await client.query("BEGIN");
    const out = await fn(client);
    await client.query("COMMIT");
    return out;
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}

export const baht = (n: number | string) =>
  Number(n).toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const thaiDateTime = (d: Date | string | null | undefined) =>
  d
    ? new Date(d).toLocaleString("th-TH", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Bangkok",
      })
    : "-";
