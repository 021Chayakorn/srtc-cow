"use client";

import { useEffect, useRef, useState } from "react";

type Snap = {
  ok: boolean;
  at?: string;
  viewers?: number;
  sessions?: { applicants?: number; staff?: number; active5m?: number };
  orders?: Record<string, number>;
  settings?: Record<string, { test?: boolean; enabled?: boolean }>;
  db?: { connections?: number; size_bytes?: number; name?: string };
  recent?: { action: string; created_at: string }[];
  server?: { uptime_sec?: number; rss_mb?: number; heap_mb?: number; node?: string; host?: string };
  error?: string;
};

const num = (n: number | undefined) => (n ?? 0).toLocaleString("th-TH");
const mb = (b: number | undefined) => `${((b ?? 0) / 1048576).toFixed(1)} MB`;
const dur = (s: number | undefined) => {
  const t = s ?? 0;
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60);
  return h > 0 ? `${h} ชม. ${m} นาที` : `${m} นาที ${t % 60} วิ`;
};

function Tile({ label, value, sub, tone = "slate" }: { label: string; value: string; sub?: string; tone?: string }) {
  const tones: Record<string, string> = {
    slate: "border-slate-200 bg-white",
    green: "border-green-200 bg-green-50",
    amber: "border-amber-200 bg-amber-50",
    blue: "border-blue-200 bg-blue-50",
  };
  return (
    <div className={`rounded-2xl border p-4 ${tones[tone]}`}>
      <div className="text-xs text-slate-600">{label}</div>
      <div className="tnum text-2xl font-bold text-slate-900">{value}</div>
      {sub && <div className="text-xs text-slate-500">{sub}</div>}
    </div>
  );
}

/** หน้าสถานะระบบแบบเรียลไทม์ ผ่าน WebSocket (wss เมื่อเปิดผ่าน https) */
export default function DevLive() {
  const [snap, setSnap] = useState<Snap | null>(null);
  const [state, setState] = useState<"connecting" | "open" | "closed">("connecting");
  const ws = useRef<WebSocket | null>(null);

  useEffect(() => {
    let stop = false;
    let retry: ReturnType<typeof setTimeout>;

    const connect = () => {
      if (stop) return;
      const proto = location.protocol === "https:" ? "wss" : "ws";
      const url =
        location.port === "3000" || location.port === ""
          ? `${proto}://${location.hostname}${location.port === "3000" ? ":3001" : ""}/ws`
          : `${proto}://${location.host}/ws`;
      setState("connecting");
      const s = new WebSocket(url);
      ws.current = s;
      s.onopen = () => setState("open");
      s.onmessage = (e) => {
        try {
          setSnap(JSON.parse(e.data as string));
        } catch {}
      };
      s.onclose = () => {
        setState("closed");
        if (!stop) retry = setTimeout(connect, 3000); // ต่อใหม่เองเมื่อหลุด
      };
      s.onerror = () => s.close();
    };

    connect();
    return () => {
      stop = true;
      clearTimeout(retry);
      ws.current?.close();
    };
  }, []);

  const o = snap?.orders ?? {};
  const mode = snap?.settings?.mode?.test ? "โหมดทดสอบ" : "ใช้งานจริง";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold text-blue-950">สถานะระบบ (dev)</h1>
        <span
          className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-semibold ${
            state === "open" ? "bg-green-100 text-green-800" : state === "connecting" ? "bg-amber-100 text-amber-800" : "bg-red-100 text-red-800"
          }`}
        >
          <span className="relative flex h-2 w-2">
            {state === "open" && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-500 opacity-60" />}
            <span className={`relative inline-flex h-2 w-2 rounded-full ${state === "open" ? "bg-green-600" : state === "connecting" ? "bg-amber-500" : "bg-red-600"}`} />
          </span>
          {state === "open" ? "เชื่อมต่อ WebSocket แล้ว" : state === "connecting" ? "กำลังเชื่อมต่อ..." : "หลุดการเชื่อมต่อ — กำลังลองใหม่"}
          {snap?.at && <span className="tnum font-normal">· {new Date(snap.at).toLocaleTimeString("th-TH")}</span>}
        </span>
      </div>

      {snap?.error && (
        <div className="rounded-xl border-2 border-red-300 bg-red-50 p-3 text-sm text-red-800">{snap.error}</div>
      )}

      <section className="space-y-2">
        <h2 className="text-lg font-bold text-blue-900">ผู้ใช้ ณ ขณะนี้</h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Tile label="เปิดหน้านี้อยู่ (WebSocket)" value={num(snap?.viewers)} tone="green" />
          <Tile label="เซสชันนักเรียน/ผู้ปกครอง" value={num(snap?.sessions?.applicants)} sub="ที่ยังไม่หมดอายุ" tone="blue" />
          <Tile label="เซสชันเจ้าหน้าที่" value={num(snap?.sessions?.staff)} sub="ที่ยังไม่หมดอายุ" tone="blue" />
          <Tile label="เข้าระบบใน 5 นาทีล่าสุด" value={num(snap?.sessions?.active5m)} tone="amber" />
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-bold text-blue-900">การทำงานของระบบ</h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Tile label="ใบสั่งจองทั้งหมด" value={num(o.total)} sub={`ชั่วโมงล่าสุด +${num(o.last_hour)}`} />
          <Tile label="รอชำระ" value={num(o.pending)} tone="amber" />
          <Tile label="รอตรวจสลิป" value={num(o.slip_review)} tone="amber" />
          <Tile label="ชำระแล้ว / รับของแล้ว" value={`${num(o.paid)} / ${num(o.picked_up)}`} tone="green" />
          <Tile label="รายได้รวม" value={`${(o.revenue ?? 0).toLocaleString("th-TH", { minimumFractionDigits: 2 })} ฿`} tone="green" />
          <Tile label="โหมดระบบ" value={mode} sub={snap?.db?.name} tone={snap?.settings?.mode?.test ? "amber" : "slate"} />
          <Tile
            label="สวิตช์การใช้งาน"
            value={`${snap?.settings?.ordering?.enabled === false ? "ปิดสั่งจอง" : "เปิดสั่งจอง"}`}
            sub={`โอนเงิน: ${snap?.settings?.transfer?.enabled === false ? "ปิด" : "เปิด"} · ค้นหาชื่อ: ${snap?.settings?.name_search?.enabled ? "เปิด" : "ปิด"}`}
          />
          <Tile label="ฐานข้อมูล" value={`${num(snap?.db?.connections)} connections`} sub={mb(snap?.db?.size_bytes)} />
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-2">
          <h2 className="text-lg font-bold text-blue-900">เซิร์ฟเวอร์</h2>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 text-sm">
            <div className="grid grid-cols-2 gap-y-1">
              <span className="text-slate-500">อัปไทม์</span><span className="tnum">{dur(snap?.server?.uptime_sec)}</span>
              <span className="text-slate-500">หน่วยความจำ (RSS)</span><span className="tnum">{snap?.server?.rss_mb ?? 0} MB</span>
              <span className="text-slate-500">Heap</span><span className="tnum">{snap?.server?.heap_mb ?? 0} MB</span>
              <span className="text-slate-500">Node</span><span className="tnum">{snap?.server?.node ?? "-"}</span>
              <span className="text-slate-500">เครื่อง</span><span className="tnum">{snap?.server?.host ?? "-"}</span>
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <h2 className="text-lg font-bold text-blue-900">การกระทำล่าสุดในระบบ</h2>
          <div className="max-h-56 overflow-auto rounded-2xl border border-slate-200 bg-white p-2 text-sm">
            {(snap?.recent ?? []).length === 0 && <p className="p-2 text-slate-500">ยังไม่มี</p>}
            {(snap?.recent ?? []).map((r, i) => (
              <div key={i} className="flex justify-between gap-3 border-b border-slate-100 px-2 py-1 last:border-0">
                <span className="font-semibold text-slate-800">{r.action}</span>
                <span className="tnum text-xs text-slate-500">{new Date(r.created_at).toLocaleTimeString("th-TH")}</span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
