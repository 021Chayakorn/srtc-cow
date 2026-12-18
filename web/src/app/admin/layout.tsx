import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";
import { redirect } from "next/navigation";
import { getStaff } from "@/lib/auth";
import { one } from "@/lib/db";
import { BrandMark } from "@/components/ui";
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
        { href: "/admin", label: "แดชบอร์ด", icon: "dashboard" },
        { href: "/admin/slips", label: "ตรวจการชำระเงิน", icon: "receipt", badge: (counts?.slips ?? 0) + (counts?.cash ?? 0) },
        { href: "/admin/orders", label: "ใบสั่งจอง", icon: "clipboard" },
        { href: "/admin/cash", label: "เงินสดรายวัน", icon: "banknote" },
      ],
    },
    {
      title: "ข้อมูลหลัก",
      items: [
        { href: "/admin/applicants", label: "นักเรียน / ย้ายแผนก", icon: "users" },
        { href: "/admin/catalogs", label: "ใบสั่งจองรายแผนก", icon: "building" },
        { href: "/admin/products", label: "สินค้า / ไซซ์", icon: "shirt" },
      ],
    },
    {
      title: "ระบบ",
      items: [
        { href: "/admin/users", label: "ผู้ใช้เจ้าหน้าที่", icon: "shield" },
        { href: "/admin/settings", label: "ตั้งค่า", icon: "settings" },
        { href: "/admin/data", label: "รีเซ็ต / นำเข้ารายชื่อ", icon: "refresh" },
        { href: "/admin/backup", label: "สำรอง / กู้คืน", icon: "database" },
        { href: "/admin/dev", label: "dev · สถานะระบบ", icon: "refresh" },
      ],
    },
  ];

  return (
    <div className="min-h-dvh">
      <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1440px] items-center gap-3 px-4 py-3 sm:px-6">
          <AdminNav groups={groups} variant="trigger" />
          <Link href="/admin" className="flex items-center gap-2.5">
            <BrandMark size="sm" />
            <span className="whitespace-nowrap text-lg font-bold text-slate-900">
              ระบบแอดมิน <span className="hidden font-normal text-slate-400 sm:inline">· งานสหการ</span>
            </span>
          </Link>
          <div className="ml-auto flex items-center gap-2.5">
            <ThemeToggle />
            <span className="hidden text-sm font-medium text-slate-600 sm:inline">{me.fullName}</span>
            <form action={staffLogoutAction}>
              <button className="btn-danger btn-sm border border-red-800"><span>ออก<span className="hidden sm:inline">จากระบบ</span></span></button>
            </form>
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-[1440px] gap-6 px-4 py-5 sm:px-6">
        <AdminNav groups={groups} variant="sidebar" />
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
