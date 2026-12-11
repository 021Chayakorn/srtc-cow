import "server-only";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import { createHash, randomUUID } from "node:crypto";
import path from "node:path";
import { one, query } from "./db";

export const UPLOAD_DIR = process.env.UPLOAD_DIR ?? path.join(process.cwd(), "uploads");
const MAX_BYTES = 8 * 1024 * 1024;
/** สลิปรับเฉพาะไฟล์รูป (ไม่รับ PDF/ไฟล์อื่น) */
export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

function matchesMagicBytes(buf: Buffer, mime: string): boolean {
  if (mime === "image/jpeg") return buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  if (mime === "image/png")
    return buf.length >= 4 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  if (mime === "image/webp")
    return (
      buf.length >= 12 &&
      buf.subarray(0, 4).toString("ascii") === "RIFF" &&
      buf.subarray(8, 12).toString("ascii") === "WEBP"
    );
  if (mime === "image/heic") return buf.length >= 12 && buf.subarray(4, 8).toString("ascii") === "ftyp";
  if (mime === "application/pdf") return buf.length >= 5 && buf.subarray(0, 5).toString("ascii") === "%PDF-";
  return false;
}

export async function saveUpload(file: File) {
  if (file.size > MAX_BYTES) throw new Error("ไฟล์ใหญ่เกิน 8 MB กรุณาถ่ายใหม่หรือย่อรูป");
  const type = file.type || "application/octet-stream";
  if (!ALLOWED_IMAGE_TYPES.includes(type)) throw new Error("รองรับเฉพาะไฟล์รูปภาพ (JPG, PNG, WEBP) เท่านั้น");

  const buf = Buffer.from(await file.arrayBuffer());
  if (!matchesMagicBytes(buf, type)) throw new Error("ไฟล์นี้ไม่ใช่รูปภาพจริง กรุณาแนบรูปสลิป (JPG, PNG, WEBP)");
  const sha = createHash("sha256").update(buf).digest("hex");
  const ext = type === "image/jpeg" ? "jpg" : type.split("/")[1] || "bin";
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
