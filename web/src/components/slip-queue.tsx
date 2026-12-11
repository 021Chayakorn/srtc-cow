import { InstantSearch } from "./instant-search";
import { SlipCard, type SlipRow } from "./slip-card";
import { Alert } from "./ui";
import { Pager } from "./pager";

export type SlipQueueData = { rows: SlipRow[]; total: number; page: number; pages: number; pageSize: number };

/**
 * คิวสลิปรอตรวจ: ช่องค้นหา + รายการแบบกะทัดรัด + แบ่งหน้า
 * keep = query string อื่นของหน้าที่ต้องคงไว้ตอนค้นหา/เปลี่ยนหน้า
 */
export function SlipQueue({
  data,
  q,
  basePath,
  keep = {},
  qKey = "sq",
  pageKey = "sp",
  maxH = "max-h-[60vh]",
}: {
  data: SlipQueueData;
  q: string | null;
  basePath: string;
  keep?: Record<string, string>;
  qKey?: string;
  pageKey?: string;
  maxH?: string;
}) {
  const href = (page: number) => {
    const p = new URLSearchParams(keep);
    if (q) p.set(qKey, q);
    if (page > 1) p.set(pageKey, String(page));
    const s = p.toString();
    return s ? `${basePath}?${s}` : basePath;
  };

  return (
    <div className="space-y-3">
      <InstantSearch
        qKey={qKey}
        pageKey={pageKey}
        hotkey={false}
        label="ค้นหาสลิป"
        placeholder="ค้นหาสลิป: ชื่อ / รหัสผู้สมัคร / เลขใบสั่งจอง"
      />

      {data.total === 0 ? (
        <Alert kind={q ? "info" : "ok"}>{q ? `ไม่พบสลิปที่ตรงกับ “${q}”` : "ไม่มีสลิปค้างตรวจ"}</Alert>
      ) : (
        <>
          <Pager page={data.page} pages={data.pages} total={data.total} pageSize={data.pageSize} href={href} unit="ใบ" />
          <div className={`table-shell divide-y divide-slate-100 overflow-y-auto pb-1 [scrollbar-gutter:stable] ${maxH}`}>
            {data.rows.map((s) => (
              <SlipCard key={s.payment_id} s={s} />
            ))}
          </div>
          {data.pages > 1 && <Pager page={data.page} pages={data.pages} total={data.total} pageSize={data.pageSize} href={href} unit="ใบ" />}
        </>
      )}
    </div>
  );
}
