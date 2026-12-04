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

  const [slips, depts, rows] = await Promise.all([
    slipQueue(),
    departments(),
    deptId || q ? applicantTable({ departmentId: deptId, q }) : Promise.resolve([]),
  ]);
  const dups = await Promise.all(slips.map((s) => duplicateSlip(s.slip_file_id, s.order_id)));

  return (
    <div className="min-h-dvh">
      <Header
        title="ระบบเจ้าหน้าที่ / ครู"
        subtitle={`${me.fullName} · ${me.roles.join(", ")}`}
        right={
          <div className="flex gap-2">
            {me.roles.includes("ADMIN") && (
              <Link href="/admin" className="btn-primary btn-sm">หน้าแอดมิน</Link>
            )}
            <form action={staffLogoutAction}>
              <button className="btn-ghost btn-sm">ออกจากระบบ</button>
            </form>
          </div>
        }
      />

      <main className="mx-auto max-w-5xl space-y-6 px-5 py-6">
        <section className="space-y-4">
          <h2 className="text-2xl font-bold text-blue-900">
            สลิปรอตรวจสอบ <span className="text-slate-500">({slips.length})</span>
          </h2>
          {slips.length === 0 ? (
            <Alert kind="ok">ไม่มีสลิปค้างตรวจ</Alert>
          ) : (
            slips.map((s, i) => <SlipCard key={s.payment_id} s={s} duplicates={dups[i].map((d) => d.order_no)} />)
          )}
        </section>

        <section className="space-y-4">
          <h2 className="text-2xl font-bold text-blue-900">ดูรายการสั่งของนักเรียน</h2>
          <form className="card flex flex-wrap items-end gap-3">
            <div className="min-w-56 flex-1">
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
            <div className="min-w-56 flex-1">
              <label className="label" htmlFor="q">ค้นหาชื่อ / รหัส</label>
              <input id="q" name="q" defaultValue={q ?? ""} className="input" placeholder="เช่น สมชาย หรือ 201017" />
            </div>
            <button className="btn-primary">ค้นหา</button>
          </form>

          {rows.length > 0 && (
            <div className="card overflow-x-auto p-0">
              <table className="w-full text-left text-base">
                <thead className="bg-slate-100 text-slate-700">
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
                    <tr key={r.applicant_id} className="border-t border-slate-200">
                      <td className="p-3 font-semibold">
                        {!r.is_paid && <span className="mr-1 text-xl font-bold text-red-600">*</span>}
                        {r.full_name}
                      </td>
                      <td className="p-3 font-mono text-sm">{r.applicant_code}</td>
                      <td className="p-3">{r.dept_name}</td>
                      <td className="p-3">{r.status ? <StatusBadge status={r.status} /> : <span className="text-slate-400">ยังไม่สั่งจอง</span>}</td>
                      <td className="p-3 text-right">{r.total_amount ? baht(r.total_amount) : "-"}</td>
                      <td className="p-3">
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
          <Alert kind="info">
            เครื่องหมาย <span className="font-bold text-red-600">*</span> สีแดงหน้าชื่อ = ยังไม่ชำระเงิน
            (จะไม่มีปุ่มดูรายการที่สั่ง)
          </Alert>
        </section>
      </main>
    </div>
  );
}
