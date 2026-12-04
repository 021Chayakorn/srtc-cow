import Link from "next/link";
import { redirect } from "next/navigation";
import { getStaff } from "@/lib/auth";
import { one } from "@/lib/db";
import { staffLogoutAction } from "../staff/actions";
import { AdminNav, type NavGroup } from "./nav";

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const me = await getStaff();
  if (!me) redirect("/staff/login");
  if (!me.roles.includes("ADMIN")) redirect("/staff");

  const counts = await one<{ slips: number; cash: number }>(
    `SELECT (SELECT count(*) FROM payment WHERE status='PENDING' AND method='TRANSFER')::int AS slips,
            (SELECT count(*) FROM "order" WHERE status='PENDING_PAYMENT' AND payment_choice='CASH')::int AS cash`,
  );

  const groups: NavGroup[] = [
    {
      title: "งานประจำวัน",
      items: [
        { href: "/admin", label: "แดชบอร์ด", icon: "📊" },
        { href: "/admin/slips", label: "ตรวจสลิป", icon: "🧾", badge: counts?.slips },
        { href: "/admin/orders", label: "ใบสั่งจอง", icon: "📋", badge: counts?.cash },
        { href: "/admin/cash", label: "เงินสดรายวัน", icon: "💵" },
      ],
    },
    {
      title: "ข้อมูลหลัก",
      items: [
        { href: "/admin/applicants", label: "นักเรียน / ย้ายแผนก", icon: "👨‍🎓" },
        { href: "/admin/catalogs", label: "ใบสั่งจองรายแผนก", icon: "🏫" },
        { href: "/admin/products", label: "สินค้า / ไซซ์", icon: "👕" },
      ],
    },
    {
      title: "ระบบ",
      items: [
        { href: "/admin/users", label: "ผู้ใช้เจ้าหน้าที่", icon: "🔐" },
        { href: "/admin/settings", label: "ตั้งค่า", icon: "⚙️" },
        { href: "/admin/backup", label: "สำรอง / กู้คืน", icon: "💾" },
      ],
    },
  ];

  return (
    <div className="min-h-dvh bg-slate-50">
      <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white shadow-sm">
        <div className="mx-auto flex max-w-[1500px] items-center gap-4 px-4 py-3">
          <AdminNav groups={groups} variant="trigger" />
          <Link href="/admin" className="text-xl font-bold text-blue-900">
            ระบบแอดมิน <span className="hidden text-slate-400 sm:inline">· งานสหการ</span>
          </Link>
          <div className="ml-auto flex items-center gap-3">
            <span className="hidden text-base text-slate-600 sm:inline">{me.fullName}</span>
            <form action={staffLogoutAction}>
              <button className="btn-ghost btn-sm">ออกจากระบบ</button>
            </form>
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-[1500px] gap-6 px-4 py-6">
        <AdminNav groups={groups} variant="sidebar" />
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
