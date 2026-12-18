import Link from "next/link";
import { cashQueue, slipQueue } from "@/lib/staff-data";
import { SlipQueue } from "@/components/slip-queue";
import { CashQueue } from "@/components/cash-queue";
import { AutoRefresh } from "@/components/auto-refresh";

export default async function AdminSlips({ searchParams }: PageProps<"/admin/slips">) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" && sp.q.trim() ? sp.q.trim() : null;
  const page = Number(sp.page) || 1;
  const tab = sp.tab === "cash" ? "cash" : "slip";

  // ดึงทั้งสองคิวเสมอ เพื่อให้ตัวเลขบนแท็บตรงกับความจริงทั้งคู่
  const [slips, cash] = await Promise.all([
    slipQueue({ q: tab === "slip" ? q : null, page: tab === "slip" ? page : 1 }),
    cashQueue({ q: tab === "cash" ? q : null, page: tab === "cash" ? page : 1 }),
  ]);

  const tabs = [
    { key: "slip", label: "สลิปโอนเงิน", total: slips.total, href: "/admin/slips" },
    { key: "cash", label: "เงินสด", total: cash.total, href: "/admin/slips?tab=cash" },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold text-blue-950">ตรวจการชำระเงิน</h1>
        <AutoRefresh seconds={10} label="อัปเดตอัตโนมัติทุก 10 วินาที" />
      </div>

      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => {
          const active = tab === t.key;
          return (
            <Link
              key={t.key}
              href={t.href}
              className={`inline-flex items-center gap-2 rounded-xl border-2 px-4 py-2 text-base font-semibold ${
                active
                  ? "border-blue-700 bg-blue-700 text-white"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
              }`}
            >
              {t.label}
              <span
                className={`tnum rounded-full px-2 py-0.5 text-sm font-bold ${
                  active ? "bg-white text-blue-800" : t.total > 0 ? "bg-red-600 text-white" : "bg-slate-200 text-slate-600"
                }`}
              >
                {t.total}
              </span>
            </Link>
          );
        })}
      </div>

      {tab === "slip" ? (
        <SlipQueue data={slips} q={q} basePath="/admin/slips" qKey="q" pageKey="page" />
      ) : (
        <CashQueue data={cash} q={q} basePath="/admin/slips" keep={{ tab: "cash" }} qKey="q" pageKey="page" />
      )}
    </div>
  );
}
