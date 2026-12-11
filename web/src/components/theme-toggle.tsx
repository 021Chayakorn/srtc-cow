"use client";

import { useEffect, useSyncExternalStore } from "react";

type Theme = "light" | "dark";

const listeners = new Set<() => void>();
function current(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}
function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

/** ปุ่มสลับธีม สว่าง / มืด (จำค่าไว้ในเครื่อง) */
export function ThemeToggle({ className = "" }: { className?: string }) {
  const theme = useSyncExternalStore(subscribe, current, () => "light" as Theme);
  const dark = theme === "dark";
  const toggle = () => {
    const next: Theme = dark ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    document.documentElement.style.colorScheme = next;
    try {
      localStorage.setItem("theme", next);
    } catch {}
    listeners.forEach((l) => l());
  };
  return (
    <button
      type="button"
      onClick={toggle}
      className={`theme-toggle inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition ${className}`}
      aria-label={dark ? "เปลี่ยนเป็นธีมสว่าง" : "เปลี่ยนเป็นธีมมืด"}
      title={dark ? "ธีมสว่าง" : "ธีมมืด"}
    >
      {dark ? (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
        </svg>
      ) : (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
        </svg>
      )}
    </button>
  );
}

/** สคริปต์ตั้งธีมก่อนหน้าเว็บแสดง (กันจอกะพริบขาว) — ค่าเริ่มต้นตามโหมดของเครื่อง */
export const THEME_INIT = `(function(){try{var t=localStorage.getItem("theme");if(t!=="light"&&t!=="dark")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";var d=document.documentElement;d.dataset.theme=t;d.style.colorScheme=t;}catch(e){}})();`;

function applySaved() {
  let t: string | null = null;
  try {
    t = localStorage.getItem("theme");
  } catch {}
  if (t !== "light" && t !== "dark") t = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  const d = document.documentElement;
  if (d.dataset.theme !== t) {
    d.dataset.theme = t;
    d.style.colorScheme = t;
    listeners.forEach((l) => l());
  }
}

/** คงธีมไว้เสมอ — ถ้า React เรนเดอร์ <html> ใหม่แล้วค่าธีมหาย จะตั้งกลับให้ทันที */
export function ThemeSync() {
  useEffect(() => {
    applySaved();
    const mo = new MutationObserver(() => {
      if (!document.documentElement.dataset.theme) applySaved();
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => mo.disconnect();
  }, []);
  return null;
}
