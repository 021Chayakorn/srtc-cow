"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

export type NavItem = { href: string; label: string; icon: string; badge?: number };
export type NavGroup = { title: string; items: NavItem[] };

function Item({ it, onClick }: { it: NavItem; onClick?: () => void }) {
  const path = usePathname();
  const active = it.href === "/admin" ? path === "/admin" : path.startsWith(it.href);
  return (
    <Link
      href={it.href}
      onClick={onClick}
      className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-lg font-semibold transition ${
        active ? "bg-blue-700 text-white shadow" : "text-slate-700 hover:bg-blue-50 hover:text-blue-800"
      }`}
    >
      <span className="w-6 text-center text-xl">{it.icon}</span>
      <span className="flex-1">{it.label}</span>
      {!!it.badge && (
        <span className={`rounded-full px-2 py-0.5 text-sm font-bold ${active ? "bg-white text-blue-800" : "bg-red-600 text-white"}`}>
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
      <nav className="hidden w-64 shrink-0 lg:block">
        <div className="sticky top-20 space-y-5 pb-8">
          {groups.map((g) => (
            <div key={g.title}>
              <div className="px-3 pb-1 text-sm font-bold uppercase tracking-wide text-slate-400">{g.title}</div>
              <div className="space-y-1">
                {g.items.map((it) => <Item key={it.href} it={it} />)}
              </div>
            </div>
          ))}
        </div>
      </nav>
    );
  }

  return (
    <>
      {/* มือถือ: ปุ่มเปิดเมนู */}
      <button onClick={() => setOpen(true)} className="btn-ghost btn-sm lg:hidden" aria-label="เปิดเมนู">
        ☰ เมนู
      </button>

      {/* มือถือ: ลิ้นชักเมนู */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" onClick={() => setOpen(false)}>
          <div className="absolute inset-0 bg-black/50" />
          <div
            className="absolute inset-y-0 left-0 w-72 overflow-y-auto bg-white p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button onClick={() => setOpen(false)} className="btn-ghost btn-sm mb-4 w-full">✕ ปิดเมนู</button>
            <div className="space-y-5">
              {groups.map((g) => (
                <div key={g.title}>
                  <div className="px-3 pb-1 text-sm font-bold uppercase tracking-wide text-slate-400">{g.title}</div>
                  <div className="space-y-1">
                    {g.items.map((it) => <Item key={it.href} it={it} onClick={() => setOpen(false)} />)}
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
