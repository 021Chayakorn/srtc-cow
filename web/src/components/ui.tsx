import Link from "next/link";
import type { ReactNode } from "react";

export const STATUS_LABEL: Record<string, string> = {
  DRAFT: "ร่าง",
  PENDING_PAYMENT: "รอชำระเงิน",
  SLIP_REVIEW: "รอตรวจสลิป",
  PAID: "ชำระแล้ว",
  PICKED_UP: "รับของแล้ว",
  CANCELLED: "ยกเลิก",
};

const STATUS_CLASS: Record<string, string> = {
  PENDING_PAYMENT: "bg-amber-100 text-amber-900",
  SLIP_REVIEW: "bg-blue-100 text-blue-900",
  PAID: "bg-green-100 text-green-900",
  PICKED_UP: "bg-slate-200 text-slate-800",
  CANCELLED: "bg-red-100 text-red-900",
  DRAFT: "bg-slate-100 text-slate-700",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`badge ${STATUS_CLASS[status] ?? "bg-slate-100"}`}>
      {STATUS_LABEL[status] ?? status}
    </span>
  );
}

export function Header({
  title,
  subtitle,
  right,
}: {
  title: string;
  subtitle?: string;
  right?: ReactNode;
}) {
  return (
    <header className="no-print border-b-4 border-blue-700 bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-4">
        <Link href="/" className="block">
          <div className="text-2xl font-bold text-blue-900">{title}</div>
          {subtitle && <div className="text-base text-slate-600">{subtitle}</div>}
        </Link>
        {right}
      </div>
    </header>
  );
}

export function Alert({
  kind = "info",
  children,
}: {
  kind?: "info" | "warn" | "error" | "ok";
  children: ReactNode;
}) {
  const cls = {
    info: "border-blue-300 bg-blue-50 text-blue-900",
    warn: "border-amber-300 bg-amber-50 text-amber-900",
    error: "border-red-300 bg-red-50 text-red-900",
    ok: "border-green-300 bg-green-50 text-green-900",
  }[kind];
  return <div className={`rounded-xl border-2 p-4 text-lg ${cls}`}>{children}</div>;
}

/** เครดิตผู้พัฒนา แสดงท้ายทุกหน้า */
export function Credit() {
  return (
    <footer className="no-print mt-10 border-t border-slate-200 py-6 text-center">
      <div className="text-base font-bold tracking-wide text-slate-500">DEVELOP BY UKC_TEAM</div>
      <div className="text-sm text-slate-400">
        ระบบสั่งจองเครื่องแบบและอุปกรณ์การเรียน · กิจกรรมส่งเสริมสหการ วิทยาลัยเทคนิคสุราษฎร์ธานี
      </div>
    </footer>
  );
}
