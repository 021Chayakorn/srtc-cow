"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  IconBanknote,
  IconBuilding,
  IconClipboard,
  IconDashboard,
  IconDatabase,
  IconRefresh,
  IconMenu,
  IconReceipt,
  IconSettings,
  IconShield,
  IconShirt,
  IconUsers,
  IconX,
} from "@/components/icons";

export type NavIconName =
  | "dashboard"
  | "receipt"
  | "clipboard"
  | "banknote"
  | "users"
  | "building"
  | "shirt"
  | "shield"
  | "settings"
  | "database"
  | "refresh";

export type NavItem = { href: string; label: string; icon: NavIconName; badge?: number };
export type NavGroup = { title: string; items: NavItem[] };

const ICONS: Record<NavIconName, React.ComponentType<{ size?: number; className?: string }>> = {
  dashboard: IconDashboard,
  receipt: IconReceipt,
  clipboard: IconClipboard,
  banknote: IconBanknote,
  users: IconUsers,
  building: IconBuilding,
  shirt: IconShirt,
  shield: IconShield,
  settings: IconSettings,
  database: IconDatabase,
  refresh: IconRefresh,
};

function Item({ it, onClick }: { it: NavItem; onClick?: () => void }) {
  const path = usePathname();
  const active = it.href === "/admin" ? path === "/admin" : path.startsWith(it.href);
  const Icon = ICONS[it.icon];
  return (
    <Link
      href={it.href}
      onClick={onClick}
      className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition sm:text-base ${
        active
          ? "bg-blue-700 text-white"
          : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
      }`}
    >
      <Icon size={19} className={active ? "text-white" : "text-slate-500"} />
      <span className="flex-1">{it.label}</span>
      {!!it.badge && (
        <span
          className={`tnum rounded-full px-2 py-0.5 text-xs font-bold ${
            active ? "bg-white text-blue-800" : "bg-red-600 text-white"
          }`}
        >
          {it.badge}
        </span>
      )}
    </Link>
  );
}

export function AdminNav({ groups, variant }: { groups: NavGroup[]; variant: "trigger" | "sidebar" }) {
  const [open, setOpen] = useState(false);

  if (variant === "sidebar") {
    return (
      <nav aria-label="เมนูแอดมิน" className="hidden w-60 shrink-0 self-start lg:block">
        <div className="card space-y-5 p-3">
          {groups.map((g) => (
            <div key={g.title}>
              <div className="px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-slate-400">
                {g.title}
              </div>
              <div className="space-y-0.5">
                {g.items.map((it) => (
                  <Item key={it.href} it={it} />
                ))}
              </div>
            </div>
          ))}
        </div>
      </nav>
    );
  }

  return (
    <>
      <button onClick={() => setOpen(true)} className="btn-ghost btn-sm lg:hidden" aria-label="เปิดเมนู">
        <IconMenu size={18} />
        <span>เมนู</span>
      </button>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" onClick={() => setOpen(false)}>
          <div className="absolute inset-0 bg-slate-950/50" />
          <div
            className="absolute inset-y-0 left-0 w-72 overflow-y-auto bg-white p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-3">
              <span className="text-base font-bold text-slate-900">เมนูแอดมิน</span>
              <button onClick={() => setOpen(false)} className="btn-ghost btn-sm" aria-label="ปิดเมนู">
                <IconX size={18} />
              </button>
            </div>
            <div className="space-y-5">
              {groups.map((g) => (
                <div key={g.title}>
                  <div className="px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-slate-400">
                    {g.title}
                  </div>
                  <div className="space-y-0.5">
                    {g.items.map((it) => (
                      <Item key={it.href} it={it} onClick={() => setOpen(false)} />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
