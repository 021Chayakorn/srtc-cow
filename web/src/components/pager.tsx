import Link from "next/link";

/** ตัวเปลี่ยนหน้า: แสดงช่วงรายการ + ปุ่มหน้าแรก/ก่อนหน้า/เลขหน้า/ถัดไป/สุดท้าย */
export function Pager({
  page,
  pages,
  total,
  pageSize,
  href,
  unit = "รายการ",
}: {
  page: number;
  pages: number;
  total: number;
  pageSize: number;
  href: (page: number) => string;
  unit?: string;
}) {
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  const nums: (number | "…")[] = [];
  for (let p = 1; p <= pages; p++) {
    if (p === 1 || p === pages || Math.abs(p - page) <= 1) nums.push(p);
    else if (nums[nums.length - 1] !== "…") nums.push("…");
  }
  const btn = "inline-flex h-9 min-w-9 items-center justify-center rounded-lg border px-2.5 text-sm font-semibold transition";
  return (
    <nav className="flex flex-wrap items-center justify-between gap-2" aria-label="เปลี่ยนหน้า">
      <span className="text-sm text-slate-600">
        แสดง <b className="tnum">{from.toLocaleString()}–{to.toLocaleString()}</b> จาก{" "}
        <b className="tnum">{total.toLocaleString()}</b> {unit}
      </span>
      {pages > 1 && (
        <div className="flex flex-wrap items-center gap-1">
          {page > 1 ? (
            <Link href={href(page - 1)} className={`${btn} border-slate-200 bg-white text-slate-700 hover:border-blue-400`} aria-label="หน้าก่อนหน้า">
              ‹
            </Link>
          ) : (
            <span className={`${btn} border-slate-100 text-slate-300`}>‹</span>
          )}
          {nums.map((n, i) =>
            n === "…" ? (
              <span key={`e${i}`} className="px-1 text-slate-400">…</span>
            ) : (
              <Link
                key={n}
                href={href(n)}
                aria-current={n === page ? "page" : undefined}
                className={`${btn} tnum ${
                  n === page ? "border-blue-700 bg-blue-700 text-white" : "border-slate-200 bg-white text-slate-700 hover:border-blue-400"
                }`}
              >
                {n}
              </Link>
            ),
          )}
          {page < pages ? (
            <Link href={href(page + 1)} className={`${btn} border-slate-200 bg-white text-slate-700 hover:border-blue-400`} aria-label="หน้าถัดไป">
              ›
            </Link>
          ) : (
            <span className={`${btn} border-slate-100 text-slate-300`}>›</span>
          )}
        </div>
      )}
    </nav>
  );
}
