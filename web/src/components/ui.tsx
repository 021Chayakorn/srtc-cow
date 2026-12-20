import Link from "next/link";
import { ThemeToggle } from "./theme-toggle";
import type { ReactNode } from "react";
import Image from "next/image";
import { IconAlert, IconCheckCircle, IconInfo } from "./icons";

export const STATUS_LABEL: Record<string, string> = {
  DRAFT: "ร่าง",
  PENDING_PAYMENT: "รอชำระเงิน",
  SLIP_REVIEW: "รอตรวจสลิป",
  PAID: "ชำระแล้ว",
  PICKED_UP: "รับของแล้ว",
  PARTIAL: "จ่ายของไม่ครบ",
  CANCELLED: "ยกเลิก",
};

const STATUS_STYLE: Record<string, { badge: string; dot: string }> = {
  PENDING_PAYMENT: {
    badge: "bg-amber-50 text-amber-800 border-amber-200",
    dot: "bg-amber-500",
  },
  SLIP_REVIEW: {
    badge: "bg-blue-50 text-blue-800 border-blue-200",
    dot: "bg-blue-600",
  },
  PAID: {
    badge: "bg-emerald-50 text-emerald-800 border-emerald-200",
    dot: "bg-emerald-600",
  },
  PARTIAL: {
    badge: "bg-amber-50 text-amber-900 border-amber-300",
    dot: "bg-amber-500",
  },
  PICKED_UP: {
    badge: "bg-slate-100 text-slate-700 border-slate-200",
    dot: "bg-slate-500",
  },
  CANCELLED: {
    badge: "bg-red-50 text-red-800 border-red-200",
    dot: "bg-red-600",
  },
  DRAFT: {
    badge: "bg-slate-100 text-slate-600 border-slate-200",
    dot: "bg-slate-400",
  },
};

export function StatusBadge({ status }: { status: string }) {
  const st = STATUS_STYLE[status] ?? {
    badge: "bg-slate-100 text-slate-700 border-slate-200",
    dot: "bg-slate-400",
  };
  return (
    <span className={`badge ${st.badge}`}>
      <span className={`h-2 w-2 shrink-0 rounded-full ${st.dot}`} aria-hidden="true" />
      {STATUS_LABEL[status] ?? status}
    </span>
  );
}

export function BrandMark({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const px = size === "lg" ? 120 : size === "sm" ? 44 : 56;
  return (
    <Image
      src="/srtc-logo.png"
      alt="ตราวิทยาลัยเทคนิคสุราษฎร์ธานี"
      width={px}
      height={px}
      priority
      className="shrink-0 object-contain"
      style={{ width: px, height: px }}
    />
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
    <header className="no-print sticky top-0 z-20 border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link href="/" className="flex min-w-0 items-center gap-3">
          <BrandMark size="sm" />
          <div className="min-w-0">
            <div className="truncate text-lg font-bold leading-tight text-slate-900 sm:text-xl">
              {title}
            </div>
            {subtitle && <div className="truncate text-sm text-slate-500">{subtitle}</div>}
          </div>
        </Link>
        <div className="flex shrink-0 items-center gap-2">
          <ThemeToggle />
          {right}
        </div>
      </div>
    </header>
  );
}

const ALERT_STYLE = {
  info: { wrap: "border-blue-200 bg-blue-50 text-blue-900", Icon: IconInfo, iconCls: "text-blue-700" },
  warn: { wrap: "border-amber-200 bg-amber-50 text-amber-900", Icon: IconAlert, iconCls: "text-amber-700" },
  error: { wrap: "border-red-200 bg-red-50 text-red-900", Icon: IconAlert, iconCls: "text-red-700" },
  ok: { wrap: "border-emerald-200 bg-emerald-50 text-emerald-900", Icon: IconCheckCircle, iconCls: "text-emerald-700" },
} as const;

export function Alert({
  kind = "info",
  children,
}: {
  kind?: "info" | "warn" | "error" | "ok";
  children: ReactNode;
}) {
  const { wrap, Icon, iconCls } = ALERT_STYLE[kind];
  return (
    <div role={kind === "error" ? "alert" : "status"} className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-base leading-relaxed ${wrap}`}>
      <Icon size={20} className={`mt-0.5 ${iconCls}`} />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

/** เครดิตผู้พัฒนา แสดงท้ายทุกหน้า */
export function Credit() {
  return (
    <footer className="no-print mt-10 border-t border-slate-200 py-5 text-center">
      <div className="mx-auto max-w-4xl px-4">
        <div className="text-xs font-semibold tracking-wider text-slate-500">DEVELOP BY UKC_TEAM</div>
        <div className="mt-0.5 text-xs text-slate-400">
          กิจกรรมส่งเสริมสหการ วิทยาลัยเทคนิคสุราษฎร์ธานี
        </div>
        <div className="mt-0.5 text-xs text-slate-400">เวอร์ชัน {process.env.NEXT_PUBLIC_APP_VERSION}</div>
      </div>
    </footer>
  );
}
