import { applicantTable, departments } from "@/lib/staff-data";
import { query } from "@/lib/db";
import { StatusBadge } from "@/components/ui";
import { IconPlus } from "@/components/icons";
import { moveDepartmentAction, saveApplicantAction, deleteApplicantAction } from "../actions";

export default async function AdminApplicants({ searchParams }: PageProps<"/admin/applicants">) {
  const sp = await searchParams;
  const depts = await departments();
  const deptId = typeof sp.dept === "string" && sp.dept ? Number(sp.dept) : null;
  const q = typeof sp.q === "string" && sp.q.trim() ? sp.q.trim() : null;
  const rows = deptId || q ? await applicantTable({ departmentId: deptId, q, limit: 300 }) : [];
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

      <form className="card flex flex-wrap items-end gap-3">
        <div className="min-w-56 flex-1">
          <label className="label" htmlFor="dept">แผนกวิชา</label>
          <select id="dept" name="dept" defaultValue={deptId ?? ""} className="input">
            <option value="">— เลือกแผนก —</option>
            {depts.map((d) => <option key={d.id} value={d.id}>{d.code} · {d.name_th}</option>)}
          </select>
        </div>
        <div className="min-w-52 flex-1">
          <label className="label" htmlFor="q">ชื่อ / รหัสผู้สมัคร</label>
          <input id="q" name="q" defaultValue={q ?? ""} className="input" placeholder="เช่น สมชาย หรือ 201017" />
        </div>
        <button className="btn-primary w-full sm:w-auto">ค้นหา</button>
      </form>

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
              {depts.map((d) => <option key={d.id} value={d.id}>{d.code} · {d.name_th}</option>)}
            </select>
          </div>
          <div><label className="label">เบอร์โทร</label><input name="phone" className="input" /></div>
          <input type="hidden" name="is_active" value="true" />
          <div className="sm:col-span-2"><button className="btn-primary">บันทึก</button></div>
        </form>
      </details>

      {rows.length > 0 && (
        <div className="table-shell overflow-x-auto">
          <table className="w-full text-left text-sm sm:text-base">
            <thead className="table-head">
              <tr>
                <th className="p-3">ชื่อ-นามสกุล</th>
                <th className="p-3">รหัส</th>
                <th className="p-3">แผนกปัจจุบัน</th>
                <th className="p-3">สถานะ</th>
                <th className="w-[30rem] p-3">ย้ายไปแผนกใหม่</th>
                <th className="p-3"></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.applicant_id} className="table-row align-top">
                  <td className="p-3 font-semibold text-slate-900">
                    {!r.is_paid && <span className="mr-1 font-bold text-red-600">*</span>}
                    {r.full_name}
                  </td>
                  <td className="tnum p-3 font-mono text-xs sm:text-sm">{r.applicant_code}</td>
                  <td className="p-3 text-slate-600">{r.dept_code} {r.dept_name}</td>
                  <td className="p-3">
                    {r.status ? <StatusBadge status={r.status} /> : <span className="text-slate-400">ยังไม่สั่ง</span>}
                  </td>
                  <td className="p-3">
                    <form action={moveDepartmentAction} className="flex flex-wrap items-center gap-2">
                      <input type="hidden" name="applicantId" value={r.applicant_id} />
                      <select name="departmentId" className="input btn-sm w-52" defaultValue="">
                        <option value="" disabled>เลือกแผนกใหม่</option>
                        {depts.map((d) => <option key={d.id} value={d.id}>{d.code} · {d.name_th}</option>)}
                      </select>
                      <input name="reason" placeholder="เหตุผล" className="input btn-sm w-40" />
                      <button className="btn-primary btn-sm">ย้าย</button>
                    </form>
                  </td>
                  <td className="p-3 text-right">
                    <form action={deleteApplicantAction}>
                      <input type="hidden" name="id" value={r.applicant_id} />
                      <button className="btn-ghost btn-sm text-red-700 hover:border-red-300 hover:bg-red-50">ปิดใช้งาน</button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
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
