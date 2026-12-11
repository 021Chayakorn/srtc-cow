/**
 * เตรียมไฟล์สำรอง (.sql จาก pg_dump) ให้กู้คืนได้อย่างปลอดภัย
 * - ตัดบรรทัด \restrict / \unrestrict ที่ pg_dump 17.6+ ใส่มา
 * - ตัด SET transaction_timeout (มีเฉพาะ PostgreSQL 17 ใช้กับฐานข้อมูล 16 ไม่ได้)
 * - ข้อมูลในบล็อก COPY ... FROM stdin (เช่น \N = ค่าว่าง) ถือเป็นข้อมูล ไม่ใช่คำสั่ง
 * - คำสั่งพิเศษของ psql อื่นๆ (\! \i \copy ฯลฯ) นอกบล็อก COPY ไม่อนุญาต
 */
export function sanitizeDump(sql: string): { ok: true; sql: string } | { ok: false; error: string; line: number } {
  const lines = sql.split(/\r?\n/);
  const out: string[] = [];
  let inCopy = false;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (inCopy) {
      out.push(l);
      if (l === "\\.") inCopy = false;
      continue;
    }
    if (/^\s*\\(un)?restrict\b/.test(l)) continue;
    if (/^\s*SET\s+transaction_timeout\b/i.test(l)) continue;
    if (/^\s*\\/.test(l)) return { ok: false, error: "ไม่อนุญาตให้มีคำสั่งพิเศษ (psql meta-command) ในไฟล์สำรอง", line: i + 1 };
    if (/^COPY\s.+\sFROM\s+stdin;\s*$/i.test(l)) inCopy = true;
    out.push(l);
  }
  if (inCopy) return { ok: false, error: "ไฟล์สำรองไม่สมบูรณ์ (ข้อมูล COPY ไม่จบ)", line: lines.length };
  return { ok: true, sql: out.join("\n") };
}
