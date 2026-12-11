import { applicantPage, departments } from "@/lib/staff-data";
import { Pager } from "@/components/pager";
import { InstantSearch } from "@/components/instant-search";
import { deptOptions, levelShort } from "@/lib/level";
import { query } from "@/lib/db";
import { StatusBadge } from "@/components/ui";
import { IconPlus } from "@/components/icons";
import { moveDepartmentAction, saveApplicantAction, deleteApplicantAction } from "../actions";

export default async function AdminApplicants({ searchParams }: PageProps<"/admin/applicants">) {
  const sp = await searchParams;
  const depts = await departments();
  const deptId = typeof sp.dept === "string" && sp.dept ? Number(sp.dept) : null;
  const q = typeof sp.q === "string" && sp.q.trim() ? sp.q.trim() : null;
  const data = await applicantPage({ departmentId: deptId, q, page: Number(sp.page) || 1, pageSize: 30 });
  const rows = data.rows;
  const pageHref = (n: number) => {
    const p = new URLSearchParams();
    if (deptId) p.set("dept", String(deptId));
    if (q) p.set("q", q);
    if (n > 1) p.set("page", String(n));
    return `/admin/applicants?${p.toString()}`;
  };
  const moves = await query<{ full_name: string; from_name: string | null; to_name: string | null; created_at: string; staff_name: string | null }>(
    `SELECT a.full_name, df.name_th AS from_name, dt.name_th AS to_name, cl.created_at, s.full_name AS staff_name
       FROM department_change_log cl
       JOIN applicant a ON a.id = cl.applicant_id
       LEFT JOIN department df ON df.id = cl.from_department_id
       LEFT JOIN department dt ON dt.id = cl.to_department_id
       LEFT JOIN staff_user s ON s.id = cl.staff_id
      ORDER BY cl.created_at DESC LIMIT 15`,
  );

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">นักเรียน / ย้ายแผนก</h1>

      <InstantSearch depts={deptOptions(depts)} />

      <details className="card">
        <summary className="flex cursor-pointer items-center gap-2 text-base font-bold text-blue-800">
          <IconPlus size={18} />
          <span>เพิ่มนักเรียนใหม่</span>
        </summary>
        <form action={saveApplicantAction} className="mt-4 grid gap-3 sm:grid-cols-2">
          <div><label className="label">รหัสผู้สมัคร</label><input name="applicant_code" className="input" required /></div>
          <div><label className="label">ชื่อ-นามสกุล</label><input name="full_name" className="input" required /></div>
          <div>
            <label className="label">แผนกวิชา</label>
            <select name="department_id" className="input" required>
              {depts.map((d) => <option key={d.id} value={d.id}>{levelShort(d.level_name)} {d.code} · {d.name_th}</option>)}
            </select>
          </div>
          <div><label className="label">เบอร์โทร</label><input name="phone" className="input" /></div>
          <input type="hidden" name="is_active" value="true" />
          <div className="sm:col-span-2"><button className="btn-primary">บันทึก</button></div>
        </form>
      </details>

      {rows.length === 0 && <p className="card text-center text-slate-500">ไม่พบนักเรียนตามเงื่อนไขนี้</p>}
      {rows.length > 0 && (
        <>
          <Pager page={data.page} pages={data.pages} total={data.total} pageSize={data.pageSize} href={pageHref} unit="คน" />
          <p className="text-xs text-slate-500">
            ย้ายแผนกได้เฉพาะระดับชั้นเดียวกัน (ปวช. ↔ ปวช., ปวส. ↔ ปวส.) · <span className="font-bold text-red-600">*</span> = ยังไม่ชำระเงิน
          </p>
          <ul className="table-shell max-h-[62vh] divide-y divide-slate-100 overflow-y-auto">
            {rows.map((r) => {
              const same = depts.filter((d) => d.level_id === r.level_id && d.id !== r.department_id);
              return (
                <li key={r.applicant_id} className="flex flex-col gap-2 px-3 py-2.5 lg:flex-row lg:items-center">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="font-semibold text-slate-900">
                        {!r.is_paid && <span className="mr-1 font-bold text-red-600">*</span>}
                        {r.full_name}
                      </span>
                      {r.status ? <StatusBadge status={r.status} /> : <span className="text-xs text-slate-400">ยังไม่สั่ง</span>}
                    </div>
                    <div className="tnum truncate text-xs text-slate-500">
                      {r.applicant_code} · <b className="text-slate-700">{levelShort(r.level_name)}</b> {r.dept_code} {r.dept_name ?? "ไม่ระบุแผนก"}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <form action={moveDepartmentAction} className="flex min-w-0 flex-1 flex-wrap items-center gap-2 sm:flex-nowrap">
                      <input type="hidden" name="applicantId" value={r.applicant_id} />
                      <select
                        name="departmentId"
                        className="input btn-sm min-w-0 flex-1 sm:w-56 sm:flex-none"
                        defaultValue=""
                        required
                        aria-label={`ย้ายแผนก ${r.full_name}`}
                        disabled={same.length === 0}
                      >
                        <option value="" disabled>
                          {same.length ? `ย้ายไปแผนก (${levelShort(r.level_name)})` : "ไม่มีแผนกระดับเดียวกัน"}
                        </option>
                        {same.map((d) => <option key={d.id} value={d.id}>{d.code} · {d.name_th}</option>)}
                      </select>
                      <input name="reason" placeholder="เหตุผล" className="input btn-sm w-28 min-w-0 flex-1 sm:w-32 sm:flex-none" />
                      <button className="btn-primary btn-sm" disabled={same.length === 0}>ย้าย</button>
                    </form>
                    <form action={deleteApplicantAction}>
                      <input type="hidden" name="id" value={r.applicant_id} />
                      <button className="btn-ghost btn-sm text-red-700 hover:border-red-300 hover:bg-red-50">ปิดใช้งาน</button>
                    </form>
                  </div>
                </li>
              );
            })}
          </ul>
          {data.pages > 1 && (
            <Pager page={data.page} pages={data.pages} total={data.total} pageSize={data.pageSize} href={pageHref} unit="คน" />
          )}
        </>
      )}

      <section className="card space-y-2.5">
        <h2 className="text-base font-bold text-slate-900">ประวัติการย้ายแผนกล่าสุด</h2>
        {moves.length === 0 && <p className="text-sm text-slate-500">ยังไม่มีการย้ายแผนก</p>}
        <ul className="space-y-1.5 text-sm">
          {moves.map((m, i) => (
            <li key={i} className="rounded-lg bg-slate-50 px-3 py-2 text-slate-700">
              <span className="tnum text-xs text-slate-500">{new Date(m.created_at).toLocaleString("th-TH")}</span> ·{" "}
              <b className="text-slate-900">{m.full_name}</b> {m.from_name} → <b>{m.to_name}</b>
              {m.staff_name ? ` (โดย ${m.staff_name})` : ""}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
