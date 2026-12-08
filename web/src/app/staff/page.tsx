import Link from "next/link";
import { redirect } from "next/navigation";
import { getStaff } from "@/lib/auth";
import { slipQueue, applicantTable, departments } from "@/lib/staff-data";
import { duplicateSlip } from "@/lib/files";
import { Header, Alert, StatusBadge } from "@/components/ui";
import { SlipCard } from "@/components/slip-card";
import { staffLogoutAction } from "./actions";
import { baht } from "@/lib/db";

export default async function StaffHome({ searchParams }: PageProps<"/staff">) {
  const me = await getStaff();
  if (!me) redirect("/staff/login");
  const sp = await searchParams;
  const deptId = sp.dept ? Number(sp.dept) : null;
  const q = typeof sp.q === "string" && sp.q.trim() ? sp.q.trim() : null;

  const canReviewSlips = me.roles.some((r) => ["ADMIN", "TEACHER", "FINANCE"].includes(r));
  const [slips, depts, rows] = await Promise.all([
    canReviewSlips ? slipQueue() : Promise.resolve([]),
    departments(),
    deptId || q ? applicantTable({ departmentId: deptId, q }) : Promise.resolve([]),
  ]);
  const dups = canReviewSlips ? await Promise.all(slips.map((s) => duplicateSlip(s.slip_file_id, s.order_id))) : [];

  return (
    <div className="min-h-dvh">
      <Header
        title="ระบบเจ้าหน้าที่"
        subtitle={`${me.fullName} · ${me.roles.join(", ")}`}
        right={
          <div className="flex items-center  gap-2">
            {me.roles.includes("ADMIN") && (
              <Link href="/admin" className="btn-primary btn-sm border border-black ">Dashboard แอดมิน</Link>
            )}
            <form action={staffLogoutAction}>
              <button className="btn-danger btn-sm   border border-black">ออกจากระบบ</button>
            </form>
          </div>
        }
      />

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-5 sm:px-6">
        {canReviewSlips && (
          <section className="space-y-3">
            <h2 className="text-xl font-bold text-slate-900">
              สลิปรอตรวจสอบ <span className="tnum text-slate-500">({slips.length})</span>
            </h2>
            {slips.length === 0 ? (
              <Alert kind="ok">ไม่มีสลิปค้างตรวจ</Alert>
            ) : (
              <div className="space-y-3">
                {slips.map((s, i) => (
                  <SlipCard key={s.payment_id} s={s} duplicates={dups[i].map((d) => d.order_no)} />
                ))}
              </div>
            )}
          </section>
        )}

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-slate-900">ค้นหารายการสั่งของนักเรียน</h2>
          <form className="card flex flex-wrap items-end gap-3">
            <div className="min-w-52 flex-1">
              <label className="label" htmlFor="dept">แผนกวิชา</label>
              <select id="dept" name="dept" defaultValue={deptId ?? ""} className="input">
                <option value="">— ทุกแผนก —</option>
                {depts.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.level_name.includes("ชั้นสูง") ? "ปวส." : d.level_name.includes("บัณฑิต") ? "ทล.บ." : "ปวช."}{" "}
                    {d.name_th}
                  </option>
                ))}
              </select>
            </div>
            <div className="min-w-52 flex-1">
              <label className="label" htmlFor="q">ชื่อ / รหัสผู้สมัคร</label>
              <input id="q" name="q" defaultValue={q ?? ""} className="input" placeholder="เช่น สมชาย หรือ 201017" />
            </div>
            <button className="btn-primary w-full sm:w-auto">ค้นหา</button>
          </form>

          {rows.length > 0 && (
            <div className="table-shell overflow-x-auto">
              <table className="w-full text-left text-sm sm:text-base">
                <thead className="table-head">
                  <tr>
                    <th className="p-3">ชื่อ-นามสกุล</th>
                    <th className="p-3">รหัส</th>
                    <th className="p-3">แผนก</th>
                    <th className="p-3">สถานะ</th>
                    <th className="p-3 text-right">ยอดเงิน</th>
                    <th className="p-3"></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.applicant_id} className="table-row">
                      <td className="p-3 font-semibold text-slate-900">
                        {!r.is_paid && <span className="mr-1 font-bold text-red-600">*</span>}
                        {r.full_name}
                      </td>
                      <td className="tnum p-3 font-mono text-xs sm:text-sm">{r.applicant_code}</td>
                      <td className="p-3 text-slate-600">{r.dept_name}</td>
                      <td className="p-3">
                        {r.status ? <StatusBadge status={r.status} /> : <span className="text-slate-400">ยังไม่สั่ง</span>}
                      </td>
                      <td className="tnum p-3 text-right font-medium">
                        {r.total_amount ? baht(r.total_amount) : "-"}
                      </td>
                      <td className="p-3 text-right">
                        {r.is_paid && r.order_no ? (
                          <Link href={`/staff/orders/${r.order_no}`} className="btn-ghost btn-sm">ดูรายการ</Link>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <p className="text-sm text-slate-500">
            หมายเหตุ: <span className="font-bold text-red-600">*</span> หน้าชื่อ = ยังไม่ชำระเงิน
          </p>
        </section>
      </main>
    </div>
  );
}
