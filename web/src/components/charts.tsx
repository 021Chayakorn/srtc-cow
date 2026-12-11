import Link from "next/link";

/** กราฟแบบเบา (HTML/SVG ล้วน ไม่ใช้ library) สำหรับหน้าแอดมิน */

export type Segment = { value: number; className: string; label: string };

const fmt = (n: number) => n.toLocaleString("th-TH", { maximumFractionDigits: 0 });

export function Legend({ items }: { items: { className: string; label: string }[] }) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
      {items.map((i) => (
        <span key={i.label} className="inline-flex items-center gap-1.5">
          <span className={`h-2.5 w-2.5 rounded-sm ${i.className}`} aria-hidden="true" />
          {i.label}
        </span>
      ))}
    </div>
  );
}

/** แถบสะสมเส้นเดียว (เช่น สัดส่วนสถานะของนักเรียนทั้งหมด) */
export function StackedBar({ segments, height = "h-4" }: { segments: Segment[]; height?: string }) {
  const total = segments.reduce((s, x) => s + x.value, 0) || 1;
  return (
    <div className={`flex w-full overflow-hidden rounded-full bg-slate-100 ${height}`} role="img"
      aria-label={segments.map((s) => `${s.label} ${fmt(s.value)}`).join(", ")}>
      {segments.map((s) =>
        s.value > 0 ? (
          <div key={s.label} className={s.className} style={{ width: `${(s.value / total) * 100}%` }} title={`${s.label}: ${fmt(s.value)}`} />
        ) : null,
      )}
    </div>
  );
}

/** แถบแนวนอนหลายแถว — แต่ละแถวมี label + แถบสะสม + ค่าทางขวา (คลิกได้ถ้ามี href) */
export function BarRows({
  rows,
  columns = 1,
}: {
  rows: { key: string; label: string; sub?: string; segments: Segment[]; total: number; right: string; href?: string }[];
  columns?: 1 | 2;
}) {
  const max = Math.max(1, ...rows.map((r) => r.total));
  return (
    <ul className={`grid gap-x-6 gap-y-1 ${columns === 2 ? "lg:grid-cols-2" : ""}`}>
      {rows.map((r) => {
        const inner = (
          <>
            <span className="min-w-0 truncate text-sm text-slate-800" title={r.label}>
              {r.sub && <span className="tnum mr-1 font-mono text-[11px] text-slate-500">{r.sub}</span>}
              {r.label}
            </span>
            <span className="flex h-3 overflow-hidden rounded-full bg-slate-100" style={{ width: `${Math.max(4, (r.total / max) * 100)}%` }}>
              {r.segments.map((s) =>
                s.value > 0 ? (
                  <span key={s.label} className={s.className} style={{ width: `${(s.value / (r.total || 1)) * 100}%` }} title={`${s.label}: ${fmt(s.value)}`} />
                ) : null,
              )}
            </span>
            <span className="tnum text-right text-xs font-semibold text-slate-700">{r.right}</span>
          </>
        );
        const cls = "grid grid-cols-[minmax(0,11rem)_1fr_5.5rem] items-center gap-2 rounded-md px-1.5 py-1";
        return (
          <li key={r.key}>
            {r.href ? (
              <Link href={r.href} className={`${cls} hover:bg-blue-50`}>
                {inner}
              </Link>
            ) : (
              <div className={cls}>{inner}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** กราฟแท่งแนวตั้ง (เช่น รายได้รายวัน) */
export function ColumnChart({
  data,
  valueLabel = (v: number) => fmt(v),
  empty = "ยังไม่มีข้อมูล",
}: {
  data: { label: string; value: number; title?: string }[];
  valueLabel?: (v: number) => string;
  empty?: string;
}) {
  if (!data.length) return <p className="py-8 text-center text-sm text-slate-500">{empty}</p>;
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="flex h-44 items-end gap-1.5 border-b border-slate-200 pt-5">
      {data.map((d) => (
        <div key={d.label} className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
          <span className="tnum invisible text-[10px] font-semibold text-slate-700 group-hover:visible">{valueLabel(d.value)}</span>
          <div
            className="w-full max-w-10 rounded-t-md bg-blue-600 transition group-hover:bg-blue-700"
            style={{ height: `${Math.max(2, (d.value / max) * 100)}%` }}
            title={d.title ?? `${d.label}: ${valueLabel(d.value)}`}
          />
          <span className="tnum w-full truncate text-center text-[10px] text-slate-500">{d.label}</span>
        </div>
      ))}
    </div>
  );
}

/**
 * แถบความคืบหน้า: ทุกแถวยาวเต็มเท่ากัน (100% = จำนวนทั้งหมดของแถวนั้น)
 * ส่วนที่ยังไม่ถึงแสดงเป็นราง (มีขอบ) — ไม่ดูเหมือนโครงหน้ากำลังโหลด
 */
export function ProgressRows({
  rows,
  columns = 1,
}: {
  rows: { key: string; label: string; sub?: string; done: number; pending: number; total: number; href?: string }[];
  columns?: 1 | 2;
}) {
  return (
    <ul className={`grid grid-cols-[minmax(0,1fr)] gap-x-8 gap-y-0.5 ${columns === 2 ? "lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]" : ""}`}>
      {rows.map((r) => {
        const t = r.total || 1;
        const pct = Math.round((r.done / t) * 100);
        const inner = (
          <>
            <div className="flex items-baseline justify-between gap-2">
              <span className="min-w-0 truncate text-sm font-medium text-slate-800" title={r.label}>
                {r.sub && <span className="tnum mr-1.5 font-mono text-[11px] text-slate-500">{r.sub}</span>}
                {r.label}
              </span>
              <span className="tnum shrink-0 text-xs text-slate-500">
                <span className="hidden sm:inline">ชำระ </span><b className="text-slate-800">{fmt(r.done)}</b>
                {r.pending > 0 && <> · รอ <b className="text-amber-700">{fmt(r.pending)}</b></>} / {fmt(r.total)}<span className="hidden sm:inline"> คน</span>
                <b className={`ml-1.5 inline-block w-9 text-right text-sm ${pct > 0 ? "text-emerald-700" : "text-slate-400"}`}>{pct}%</b>
              </span>
            </div>
            <div
              className="mt-1 flex h-2 w-full overflow-hidden rounded-full border border-slate-200 bg-slate-50"
              role="progressbar"
              aria-valuenow={pct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`${r.label} ชำระแล้ว ${pct}%`}
            >
              {r.done > 0 && <span className="bg-emerald-500" style={{ width: `${(r.done / t) * 100}%` }} />}
              {r.pending > 0 && <span className="bg-amber-400" style={{ width: `${(r.pending / t) * 100}%` }} />}
            </div>
          </>
        );
        const cls = "block rounded-lg px-2 py-1.5";
        return (
          <li key={r.key}>
            {r.href ? (
              <Link href={r.href} className={`${cls} hover:bg-blue-50`}>
                {inner}
              </Link>
            ) : (
              <div className={cls}>{inner}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
