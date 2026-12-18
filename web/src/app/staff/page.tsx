import Link from "next/link";
import { redirect } from "next/navigation";
import { getStaff } from "@/lib/auth";
import { slipQueue, cashQueue, applicantPage, departments } from "@/lib/staff-data";
import { Pager } from "@/components/pager";
import { Header, StatusBadge } from "@/components/ui";
import { SlipQueue } from "@/components/slip-queue";
import { CashQueue } from "@/components/cash-queue";
import { AutoRefresh } from "@/components/auto-refresh";
import { InstantSearch } from "@/components/instant-search";
import { deptOptions, levelShort } from "@/lib/level";
import { staffLogoutAction } from "./actions";
import { baht } from "@/lib/db";

export default async function StaffHome({ searchParams }: PageProps<"/staff">) {
  const me = await getStaff();
  if (!me) redirect("/staff/login");
  const sp = await searchParams;
  const deptId = sp.dept ? Number(sp.dept) : null;
  const q = typeof sp.q === "string" && sp.q.trim() ? sp.q.trim() : null;
  const slipQ = typeof sp.sq === "string" && sp.sq.trim() ? sp.sq.trim() : null;
  const slipPage = Number(sp.sp) || 1;

  const canReviewSlips = me.roles.some((r) => ["ADMIN", "TEACHER", "FINANCE"].includes(r));
  const canTakeCash = me.roles.some((r) => ["ADMIN", "FINANCE"].includes(r));
  const cashQ = typeof sp.cq === "string" && sp.cq.trim() ? sp.cq.trim() : null;
  const cashPage = Number(sp.cp) || 1;
  const [slips, cash, depts, list] = await Promise.all([
    canReviewSlips ? slipQueue({ q: slipQ, page: slipPage }) : Promise.resolve(null),
    canTakeCash ? cashQueue({ q: cashQ, page: cashPage }) : Promise.resolve(null),
    departments(),
    applicantPage({ departmentId: deptId, q, page: Number(sp.page) || 1 }),
  ]);
  const tab =
    sp.tab === "cash" && cash
      ? "cash"
      : sp.tab === "list" || !slips
        ? "list"
        : sp.tab === "slips"
          ? "slips"
          : slips.total > 0 && !deptId && !q
            ? "slips"
            : "list";
  const keep: Record<string, string> = { tab };
  if (deptId) keep.dept = String(deptId);
  if (q) keep.q = q;
  const rows = list.rows;
  const pageHref = (n: number) => {
    const p = new URLSearchParams(keep);
    if (slipQ) p.set("sq", slipQ);
    if (slipPage > 1) p.set("sp", String(slipPage));
    if (n > 1) p.set("page", String(n));
    return `/staff?${p.toString()}`;
  };

  return (
    <div className="min-h-dvh">
      <Header
        title="ระบบเจ้าหน้าที่"
        subtitle={`${me.fullName} · ${me.roles.join(", ")}`}
        right={
          <div className="flex items-center  gap-2">
            {me.roles.includes("ADMIN") && (
              <Link href="/admin" className="btn-primary btn-sm border border-black "><span className="sm:hidden">แอดมิน</span><span className="hidden sm:inline">Dashboard แอดมิน</span></Link>
            )}
            <form action={staffLogoutAction}>
              <button className="btn-danger btn-sm   border border-black"><span>ออก<span className="hidden sm:inline">จากระบบ</span></span></button>
            </form>
          </div>
        }
      />

      <main className="mx-auto max-w-4xl space-y-4 px-4 py-4 sm:px-6">
        {slips && (
          <nav className="flex gap-1 rounded-2xl border border-slate-200 bg-slate-100 p-1" aria-label="เลือกส่วน">
            {[
              { v: "slips", label: "สลิปรอตรวจ", n: slips.total, warn: slips.total > 0 },
              ...(cash ? [{ v: "cash", label: "เงินสด", n: cash.total, warn: cash.total > 0 }] : []),
              { v: "list", label: "ค้นหานักเรียน", n: list.counts[""], warn: false },
            ].map((t) => {
              const p = new URLSearchParams();
              for (const [k, v] of Object.entries(sp)) if (typeof v === "string" && k !== "tab") p.set(k, v);
              p.set("tab", t.v);
              const active = tab === t.v;
              return (
                <Link
                  key={t.v}
                  href={`/staff?${p.toString()}`}
                  className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-bold transition sm:text-base ${
                    active ? "bg-white text-blue-800 shadow-sm" : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {t.label}
                  <span className={`tnum rounded-full px-2 py-0.5 text-xs ${t.warn ? "bg-red-600 text-white" : "bg-slate-200 text-slate-700"}`}>
                    {t.n.toLocaleString()}
                  </span>
                </Link>
              );
            })}
          </nav>
        )}

        {(tab === "slips" || tab === "cash") && (
          <div className="flex justify-end">
            <AutoRefresh seconds={10} label="อัปเดตอัตโนมัติทุก 10 วินาที" />
          </div>
        )}

        {cash && tab === "cash" && (
          <section className="space-y-3">
            <CashQueue
              data={cash}
              q={cashQ}
              basePath="/staff"
              keep={{ ...keep, tab: "cash" }}
              qKey="cq"
              pageKey="cp"
              maxH="max-h-[calc(100dvh-17rem)]"
              canConfirm={canTakeCash}
            />
          </section>
        )}

        {slips && tab === "slips" && (
          <section className="space-y-3">
            <SlipQueue data={slips} q={slipQ} basePath="/staff" keep={list.page > 1 ? { ...keep, page: String(list.page) } : keep} maxH="max-h-[calc(100dvh-17rem)]" />
          </section>
        )}

        {tab === "list" && (
        <section className="space-y-3">
          <InstantSearch depts={deptOptions(depts)} />

          {rows.length === 0 && <p className="card text-center text-slate-500">ไม่พบนักเรียนตามเงื่อนไขนี้</p>}
          {rows.length > 0 && (
            <Pager page={list.page} pages={list.pages} total={list.total} pageSize={list.pageSize} href={pageHref} unit="คน" />
          )}
          {rows.length > 0 && (
            <div className="table-shell max-h-[calc(100dvh-24rem)] min-h-64 overflow-auto">
              <table className="w-full text-left text-sm">
                <thead className="table-head sticky top-0 z-10">
                  <tr>
                    <th className="px-3 py-2">ชื่อ-นามสกุล</th>
                    <th className="hidden px-3 py-2 sm:table-cell">รหัส</th>
                    <th className="hidden px-3 py-2 md:table-cell">แผนก</th>
                    <th className="px-3 py-2">สถานะ</th>
                    <th className="hidden px-3 py-2 text-right sm:table-cell">ยอดเงิน</th>
                    <th className="w-0 px-3 py-2"></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.applicant_id} className="table-row">
                      <td className="px-3 py-2">
                        <div className="font-semibold text-slate-900">
                          {!r.is_paid && <span className="mr-1 font-bold text-red-600">*</span>}
                          {r.full_name}
                        </div>
                        <div className="tnum text-xs text-slate-500 sm:hidden">
                          {r.applicant_code} · {levelShort(r.level_name)} {r.dept_name}
                          {r.total_amount ? ` · ${baht(r.total_amount)} ฿` : ""}
                        </div>
                        <div className="hidden text-xs text-slate-500 sm:block md:hidden">{levelShort(r.level_name)} {r.dept_name}</div>
                      </td>
                      <td className="tnum hidden px-3 py-2 font-mono text-sm sm:table-cell">{r.applicant_code}</td>
                      <td className="hidden px-3 py-2 text-slate-600 md:table-cell">{levelShort(r.level_name)} {r.dept_name}</td>
                      <td className="px-3 py-2">
                        {r.status ? <StatusBadge status={r.status} /> : <span className="text-xs whitespace-nowrap text-slate-400">ยังไม่สั่ง</span>}
                      </td>
                      <td className="tnum hidden px-3 py-2 text-right font-medium sm:table-cell">
                        {r.total_amount ? baht(r.total_amount) : "-"}
                      </td>
                      <td className="px-3 py-2 text-right">
                        {r.is_paid && r.order_no ? (
                          <Link href={`/staff/orders/${r.order_no}`} className="btn-ghost btn-sm whitespace-nowrap">ดู</Link>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {list.pages > 1 && (
            <Pager page={list.page} pages={list.pages} total={list.total} pageSize={list.pageSize} href={pageHref} unit="คน" />
          )}
          <p className="text-sm text-slate-500">
            หมายเหตุ: <span className="font-bold text-red-600">*</span> หน้าชื่อ = ยังไม่ชำระเงิน
          </p>
        </section>
        )}
      </main>
    </div>
  );
}
