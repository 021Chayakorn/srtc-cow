import "server-only";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import { createHash, randomUUID } from "node:crypto";
import path from "node:path";
import { one, query } from "./db";

export const UPLOAD_DIR = process.env.UPLOAD_DIR ?? path.join(process.cwd(), "uploads");
const MAX_BYTES = 8 * 1024 * 1024;
const ALLOWED = ["image/jpeg", "image/png", "image/webp", "image/heic", "application/pdf"];

export async function saveUpload(file: File) {
  if (file.size > MAX_BYTES) throw new Error("ไฟล์ใหญ่เกิน 8 MB กรุณาถ่ายใหม่หรือย่อรูป");
  const type = file.type || "application/octet-stream";
  if (!ALLOWED.includes(type)) throw new Error("รองรับเฉพาะรูปภาพ (JPG, PNG) หรือ PDF");

  const buf = Buffer.from(await file.arrayBuffer());
  const sha = createHash("sha256").update(buf).digest("hex");
  const ext = type === "application/pdf" ? "pdf" : type.split("/")[1] || "bin";
  const key = `${new Date().toISOString().slice(0, 10)}/${randomUUID()}.${ext}`;

  await mkdir(path.join(UPLOAD_DIR, path.dirname(key)), { recursive: true });
  await writeFile(path.join(UPLOAD_DIR, key), buf);

  const row = await one<{ id: string }>(
    `INSERT INTO upload_file (storage_key, original_name, mime_type, size_bytes, sha256)
     VALUES ($1,$2,$3,$4,$5) RETURNING id::text`,
    [key, file.name?.slice(0, 200) ?? null, type, buf.length, sha],
  );
  return row!.id;
}

export async function readUpload(id: string) {
  const f = await one<{ storage_key: string; mime_type: string; original_name: string | null }>(
    `SELECT storage_key, mime_type, original_name FROM upload_file WHERE id = $1`,
    [id],
  );
  if (!f) return null;
  const data = await readFile(path.join(UPLOAD_DIR, f.storage_key));
  return { ...f, data };
}

/** สลิปซ้ำกับออเดอร์อื่นหรือไม่ (ช่วยเจ้าหน้าที่ตรวจ) */
export async function duplicateSlip(fileId: string, orderId: number) {
  return query<{ order_no: string }>(
    `SELECT o.order_no
       FROM upload_file f
       JOIN upload_file g ON g.sha256 = f.sha256 AND g.id <> f.id
       JOIN payment p ON p.slip_file_id = g.id AND p.status <> 'VOID'
       JOIN "order" o ON o.id = p.order_id AND o.id <> $2
      WHERE f.id = $1`,
    [fileId, orderId],
  );
}
