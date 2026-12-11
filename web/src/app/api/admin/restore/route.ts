import { spawn } from "node:child_process";
import { requireStaff, audit } from "@/lib/auth";
import { sanitizeDump } from "@/lib/sql-dump";

const DSN = process.env.DATABASE_URL ?? "postgres://srtc:srtc_dev_password@localhost:5432/srtc";
const MAX_DUMP_BYTES = 50 * 1024 * 1024; // 50 MB

export async function POST(req: Request) {
  // ป้องกัน CSRF: ตรวจสอบ Origin ให้ตรงกับ Host
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (origin && host) {
    let originHost = "";
    try {
      originHost = new URL(origin).host;
    } catch {
      return new Response("invalid origin", { status: 403 });
    }
    if (originHost !== host) return new Response("forbidden origin", { status: 403 });
  }

  let me;
  try {
    me = await requireStaff(["ADMIN"]);
  } catch {
    return new Response("ไม่มีสิทธิ์", { status: 403 });
  }

  const form = await req.formData();
  if (String(form.get("confirm") ?? "").trim() !== "RESTORE")
    return new Response("ต้องพิมพ์ RESTORE เพื่อยืนยัน", { status: 400 });

  const file = form.get("dump");
  if (!(file instanceof File) || !file.size) return new Response("ไม่พบไฟล์สำรอง", { status: 400 });
  if (file.size > MAX_DUMP_BYTES) return new Response("ไฟล์สำรองใหญ่เกิน 50 MB", { status: 400 });
  const sql = await file.text();
  if (!/CREATE TABLE|COPY |INSERT INTO/i.test(sql)) return new Response("ไฟล์นี้ไม่ใช่ไฟล์สำรองฐานข้อมูล", { status: 400 });

  // ป้องกัน psql meta-command เช่น \! (shell execution), \i, \copy ที่อาจแฝงในไฟล์ SQL
  // (ข้อมูลในบล็อก COPY เช่น \N ไม่นับ และตัด \restrict / transaction_timeout ของ pg_dump 17 ออก)
  const clean = sanitizeDump(sql);
  if (!clean.ok) return new Response(`${clean.error} (บรรทัด ${clean.line})`, { status: 400 });

  const out: string = await new Promise((resolve) => {
    const child = spawn("psql", ["--set", "ON_ERROR_STOP=on", "--single-transaction", "--quiet", DSN]);
    let err = "";
    child.stderr.on("data", (c: Buffer) => (err += c.toString()));
    child.on("error", () => resolve("ERR:ไม่พบคำสั่ง psql บนเซิร์ฟเวอร์"));
    child.on("close", (code) => resolve(code === 0 ? "OK" : `ERR:${err.slice(0, 500)}`));
    child.stdin.write(clean.sql);
    child.stdin.end();
  });

  await audit("RESTORE_RUN", { staffId: me.staffId, data: { file: file.name, size: file.size, result: out.slice(0, 200) } });
  if (out.startsWith("ERR:")) return new Response(out.slice(4), { status: 500 });
  return new Response(`นำเข้าไฟล์ ${file.name} เรียบร้อย (${(file.size / 1024).toFixed(0)} KB)`);
}
