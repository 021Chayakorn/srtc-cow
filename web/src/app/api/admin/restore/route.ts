import { spawn } from "node:child_process";
import { requireStaff, audit } from "@/lib/auth";

const DSN = process.env.DATABASE_URL ?? "postgres://srtc:srtc_dev_password@localhost:5432/srtc";

export async function POST(req: Request) {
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
  const sql = await file.text();
  if (!/CREATE TABLE|COPY |INSERT INTO/i.test(sql)) return new Response("ไฟล์นี้ไม่ใช่ไฟล์สำรองฐานข้อมูล", { status: 400 });

  const out: string = await new Promise((resolve) => {
    const child = spawn("psql", ["--set", "ON_ERROR_STOP=on", "--quiet", DSN]);
    let err = "";
    child.stderr.on("data", (c: Buffer) => (err += c.toString()));
    child.on("error", () => resolve("ERR:ไม่พบคำสั่ง psql บนเซิร์ฟเวอร์"));
    child.on("close", (code) => resolve(code === 0 ? "OK" : `ERR:${err.slice(0, 500)}`));
    child.stdin.write(sql);
    child.stdin.end();
  });

  await audit("RESTORE_RUN", { staffId: me.staffId, data: { file: file.name, size: file.size, result: out.slice(0, 200) } });
  if (out.startsWith("ERR:")) return new Response(out.slice(4), { status: 500 });
  return new Response(`นำเข้าไฟล์ ${file.name} เรียบร้อย (${(file.size / 1024).toFixed(0)} KB)`);
}
