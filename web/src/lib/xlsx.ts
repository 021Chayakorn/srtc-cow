import { inflateRawSync } from "node:zlib";

/**
 * ตัวอ่านไฟล์ .xlsx แบบเบา (ไม่ต้องพึ่ง library) — อ่านค่าเซลล์ของทุกชีตเป็นข้อความ
 * รองรับ shared strings, inline strings, ตัวเลข และ boolean (ไม่ประมวลผลสูตร ใช้ค่าที่บันทึกไว้)
 */
export type Sheet = { name: string; rows: string[][] };

function unzip(buf: Buffer): Map<string, Buffer> {
  // หา End of Central Directory
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("ไฟล์นี้ไม่ใช่ไฟล์ Excel (.xlsx)");
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const files = new Map<string, Buffer>();
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error("โครงสร้างไฟล์ Excel ไม่ถูกต้อง");
    const method = buf.readUInt16LE(p + 10);
    const compSize = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    const localOff = buf.readUInt32LE(p + 42);
    const name = buf.subarray(p + 46, p + 46 + nameLen).toString("utf8");
    p += 46 + nameLen + extraLen + commentLen;

    const lNameLen = buf.readUInt16LE(localOff + 26);
    const lExtraLen = buf.readUInt16LE(localOff + 28);
    const start = localOff + 30 + lNameLen + lExtraLen;
    const data = buf.subarray(start, start + compSize);
    if (method === 0) files.set(name, data);
    else if (method === 8) files.set(name, inflateRawSync(data));
  }
  return files;
}

const decode = (s: string) =>
  s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&amp;/g, "&");

/** รวมข้อความจาก <t>…</t> ทุกตัว (รองรับ rich text ที่แบ่งเป็นหลายช่วง) */
const textOf = (xml: string) => [...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => decode(m[1])).join("");

const colIndex = (ref: string) => {
  const letters = ref.replace(/\d+/g, "");
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
};

export function readXlsx(buf: Buffer): Sheet[] {
  const files = unzip(buf);
  const get = (k: string) => files.get(k)?.toString("utf8");

  const shared: string[] = [];
  const ss = get("xl/sharedStrings.xml");
  if (ss) for (const m of ss.matchAll(/<si>([\s\S]*?)<\/si>/g)) shared.push(textOf(m[1]));

  const wb = get("xl/workbook.xml");
  const rels = get("xl/_rels/workbook.xml.rels");
  if (!wb || !rels) throw new Error("ไฟล์นี้ไม่ใช่ไฟล์ Excel (.xlsx)");
  const relTarget = new Map<string, string>();
  for (const m of rels.matchAll(/<Relationship\b[^>]*>/g)) {
    const id = /\bId="([^"]+)"/.exec(m[0])?.[1];
    const target = /\bTarget="([^"]+)"/.exec(m[0])?.[1];
    if (id && target) relTarget.set(id, target.startsWith("/") ? target.slice(1) : `xl/${target}`);
  }

  const sheets: Sheet[] = [];
  for (const m of wb.matchAll(/<sheet\b[^>]*>/g)) {
    const name = decode(/\bname="([^"]*)"/.exec(m[0])?.[1] ?? "");
    const rid = /\br:id="([^"]+)"/.exec(m[0])?.[1];
    const xml = rid ? get(relTarget.get(rid) ?? "") : undefined;
    if (!xml) continue;
    const rows: string[][] = [];
    for (const r of xml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
      const row: string[] = [];
      for (const c of r[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const attrs = c[1];
        const body = c[2] ?? "";
        const ref = /\br="([A-Z]+\d+)"/.exec(attrs)?.[1];
        const type = /\bt="([^"]+)"/.exec(attrs)?.[1];
        const v = /<v>([\s\S]*?)<\/v>/.exec(body)?.[1];
        let val = "";
        if (type === "s" && v !== undefined) val = shared[Number(v)] ?? "";
        else if (type === "inlineStr") val = textOf(body);
        else if (type === "b") val = v === "1" ? "TRUE" : "FALSE";
        else if (v !== undefined) val = decode(v);
        const idx = ref ? colIndex(ref) : row.length;
        row[idx] = val;
      }
      rows.push(Array.from(row, (x) => x ?? ""));
    }
    sheets.push({ name, rows });
  }
  return sheets;
}

export type ApplicantRow = { code: string; name: string; note: string | null; sheet: string };

/**
 * ดึงรายชื่อผู้สมัครจากไฟล์รูปแบบของวิทยาลัย:
 * แต่ละชีต = ระดับ, แถวข้อมูล = ลำดับ | รหัสผู้สมัคร | ชื่อ-นามสกุล | หมายเหตุ
 * ค้นหาชื่อรอบ (เช่น "รอบโควตา") และปีการศึกษาจากหัวกระดาษด้วย
 */
export function parseApplicants(sheets: Sheet[]) {
  const rows: ApplicantRow[] = [];
  let round: string | null = null;
  let yearBe: number | null = null;
  for (const s of sheets) {
    for (const r of s.rows) {
      const first = (r[0] ?? "").trim();
      const m = /(รอบ\S+)\s*ปีการศึกษา\s*(\d{4})/.exec(first);
      if (m) {
        round ??= m[1];
        yearBe ??= Number(m[2]);
      }
      const code = (r[1] ?? "").trim().replace(/\.0+$/, "");
      const name = (r[2] ?? "").replace(/\s+/g, " ").trim();
      if (!/^\d{9,13}$/.test(code) || !name) continue;
      const note = (r[3] ?? "").trim() || null;
      rows.push({ code, name, note, sheet: s.name });
    }
  }
  return { rows, round, yearBe };
}
