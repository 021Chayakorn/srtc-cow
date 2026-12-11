import Link from "next/link";
import { query } from "@/lib/db";
import { IconArrowLeft } from "@/components/icons";

export default async function AdminCatalogs({ searchParams }: PageProps<"/admin/catalogs">) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const normalizedQuery = q.toLowerCase();
  const rows = await query<{
    id: number;
    code: string;
    name_th: string;
    items: number;
    depts: string | null;
    note: string | null;
    level_code: string;
  }>(
    `SELECT c.id, c.code, c.name_th, c.note,
            (SELECT count(*) FROM catalog_item WHERE catalog_id=c.id AND is_active)::int AS items,
            (SELECT string_agg(d.code || ' ' || d.name_th, ', ' ORDER BY d.code)
               FROM catalog_department cd JOIN department d ON d.id=cd.department_id
              WHERE cd.catalog_id=c.id) AS depts,
            COALESCE((SELECT CASE WHEN count(DISTINCT l.code)=1 THEN min(l.code) ELSE 'OTHER' END
                        FROM catalog_department cd
                        JOIN department d ON d.id=cd.department_id
                        JOIN education_level l ON l.id=d.level_id
                       WHERE cd.catalog_id=c.id), 'OTHER') AS level_code
       FROM catalog c
       JOIN academic_year ay ON ay.id=c.academic_year_id AND ay.is_active
      ORDER BY c.code`,
  );

  const filteredRows = normalizedQuery
    ? rows.filter((row) =>
        [row.code, row.name_th, row.depts ?? "", row.note ?? ""]
          .some((value) => value.toLowerCase().includes(normalizedQuery)),
      )
    : rows;

  const groups = [
    { id: "pwc", code: "PWC", title: "ปวช.", description: "ประกาศนียบัตรวิชาชีพ" },
    { id: "pws", code: "PWS", title: "ปวส.", description: "ประกาศนียบัตรวิชาชีพชั้นสูง" },
    { id: "other", code: "OTHER", title: "ระดับอื่น", description: "หลักสูตรอื่นหรือหลายระดับ" },
  ]
    .map((group) => ({
      ...group,
      rows: filteredRows.filter((row) =>
        group.code === "OTHER"
          ? !["PWC", "PWS"].includes(row.level_code)
          : row.level_code === group.code,
      ),
    }))
    .filter((group) => group.rows.length > 0);

  // แสดงทีละระดับ (แท็บ) — ตอนค้นหาแสดงผลลัพธ์ทุกระดับรวมกัน
  const levelParam = typeof sp.level === "string" ? sp.level : "";
  const shown = q ? groups : groups.filter((g) => g.id === (groups.some((x) => x.id === levelParam) ? levelParam : groups[0]?.id));
  const tabHref = (id: string) => `/admin/catalogs?level=${id}`;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-blue-950">
          ใบสั่งจองรายแผนก{" "}
          <span className="tnum ml-1 inline-flex items-center rounded-full bg-blue-100 px-3 py-0.5 text-lg font-bold text-blue-900">
            {q ? `${filteredRows.length} / ${rows.length}` : rows.length} ใบ
          </span>
        </h1>
        <Link href="/admin" className="btn-ghost btn-sm">
          <IconArrowLeft size={16} />
          <span>กลับแดชบอร์ด</span>
        </Link>
      </div>

      <form className="card flex flex-wrap items-end gap-3">
        <div className="min-w-56 flex-1">
          <label className="label" htmlFor="catalog-search">ค้นหารหัส / ใบสั่งจอง / แผนก</label>
          <input
            id="catalog-search"
            name="q"
            defaultValue={q}
            className="input"
            placeholder="เช่น DEPT-20101 หรือ ช่างยนต์"
          />
        </div>
        <button className="btn-primary w-full  sm:w-auto">ค้นหา</button>
        {q && <Link href="/admin/catalogs" className="btn-ghost w-full sm:w-auto">รีเซ็ต</Link>}
      </form>

      {groups.length > 0 && !q && (
        <nav aria-label="กลุ่มระดับการศึกษา" className="flex flex-wrap gap-2">
          {groups.map((group) => {
            const active = shown[0]?.id === group.id;
            return (
              <Link
                key={group.id}
                href={tabHref(group.id)}
                aria-current={active ? "page" : undefined}
                className={`rounded-xl border-2 px-3 py-1.5 text-sm font-bold transition ${
                  active ? "border-blue-700 bg-blue-700 text-white" : "border-slate-200 bg-white text-slate-700 hover:border-blue-300"
                }`}
              >
                {group.title} <span className={active ? "text-blue-100" : "text-slate-500"}>({group.rows.length})</span>
              </Link>
            );
          })}
        </nav>
      )}

      {groups.length === 0 ? (
        <p role="status" className="card text-center font-medium">
          ไม่พบใบสั่งจองที่ตรงกับคำค้นหา
        </p>
      ) : shown.map((group) => (
        <section key={group.id} id={group.id} className="space-y-2">
          <h2 className="flex flex-wrap items-baseline gap-x-2 text-base font-bold text-slate-900">
            {group.title}
            <span className="text-sm font-medium text-slate-700">{group.description}</span>
            <span className="tnum rounded-full bg-blue-100 px-2.5 py-0.5 text-sm font-bold text-blue-900">
              {group.rows.length} ใบ
            </span>
          </h2>
          <div className="table-shell max-h-[62vh] overflow-auto">
            <table className="w-full text-left text-sm">
              <thead className="table-head sticky top-0 z-10">
                <tr>
                  <th className="hidden px-3 py-2 sm:table-cell">รหัส</th>
                  <th className="px-3 py-2">ชื่อใบสั่งจอง</th>
                  <th className="hidden px-3 py-2 md:table-cell">แผนกที่ใช้</th>
                  <th className="hidden px-3 py-2 text-right sm:table-cell">รายการ</th>
                  <th className="w-0 px-3 py-2"></th>
                </tr>
              </thead>
              <tbody>
                {group.rows.map((c) => (
                  <tr key={c.id} className="table-row">
                    <td className="tnum hidden whitespace-nowrap px-3 py-2 font-mono text-xs font-semibold text-slate-600 sm:table-cell">{c.code}</td>
                    <td className="max-w-0 px-3 py-2 sm:max-w-80">
                      <div className="truncate font-bold text-slate-900" title={c.note ?? undefined}>{c.name_th}</div>
                      <div className="truncate text-xs text-slate-500 md:hidden" title={c.depts ?? undefined}>
                        <span className="tnum sm:hidden">{c.code} · {c.items} รายการ · </span>
                        {c.depts}
                      </div>
                    </td>
                    <td className="hidden max-w-72 truncate px-3 py-2 text-slate-700 md:table-cell" title={c.depts ?? undefined}>{c.depts}</td>
                    <td className="tnum hidden px-3 py-2 text-right font-semibold sm:table-cell">{c.items}</td>
                    <td className="px-3 py-2 text-right">
                      <Link href={`/admin/catalogs/${c.id}`} className="btn-ghost btn-sm whitespace-nowrap">แก้ไข</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </div>
  );
}
