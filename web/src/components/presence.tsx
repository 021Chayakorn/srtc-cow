"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/** ที่อยู่ WebSocket: ตอน dev ใช้พอร์ต 3001 ตรง ๆ, บนเซิร์ฟเวอร์ผ่าน nginx เป็น wss://host/ws */
export function wsUrl(params: Record<string, string>) {
  const proto = location.protocol === "https:" ? "wss" : "ws";
  const base =
    location.port === "3000" ? `${proto}://${location.hostname}:3001/ws` : `${proto}://${location.host}/ws`;
  const q = new URLSearchParams(params).toString();
  return q ? `${base}?${q}` : base;
}

/**
 * ต่อ WebSocket ค้างไว้ทุกหน้า เพื่อให้หน้า dev นับได้ว่ามีกี่คนเปิดเว็บอยู่ตอนนี้
 * รวมคนที่เปิดค้างไว้เฉย ๆ (idle) ด้วย และรายงาน "การเคลื่อนไหว" เพื่อแยก active/idle
 */
export function Presence({ role = "guest" }: { role?: "applicant" | "staff" | "guest" }) {
  const path = usePathname();
  const sock = useRef<WebSocket | null>(null);
  const lastMove = useRef(0);

  useEffect(() => {
    let stopped = false;
    let retry: ReturnType<typeof setTimeout>;
    let ping: ReturnType<typeof setInterval>;

    const send = (msg: object) => {
      if (sock.current?.readyState === 1) sock.current.send(JSON.stringify(msg));
    };

    const onMove = () => {
      const now = Date.now();
      if (now - lastMove.current < 15000) return; // ส่งอย่างมากทุก 15 วิ
      lastMove.current = now;
      send({ t: "move" });
    };
    const onVis = () => send({ t: "vis", visible: document.visibilityState === "visible" });

    const connect = () => {
      if (stopped) return;
      try {
        const s = new WebSocket(wsUrl({ role, path: location.pathname }));
        sock.current = s;
        s.onopen = () => {
          lastMove.current = Date.now();
          send({ t: "move" });
        };
        s.onclose = () => {
          if (!stopped) retry = setTimeout(connect, 5000);
        };
        s.onerror = () => s.close();
      } catch {
        retry = setTimeout(connect, 5000);
      }
    };

    connect();
    ping = setInterval(() => send({ t: "ping" }), 25000);
    for (const ev of ["pointerdown", "keydown", "scroll", "pointermove"] as const) {
      window.addEventListener(ev, onMove, { passive: true });
    }
    document.addEventListener("visibilitychange", onVis);

    return () => {
      stopped = true;
      clearTimeout(retry);
      clearInterval(ping);
      for (const ev of ["pointerdown", "keydown", "scroll", "pointermove"] as const) {
        window.removeEventListener(ev, onMove);
      }
      document.removeEventListener("visibilitychange", onVis);
      sock.current?.close();
    };
  }, [role]);

  // ย้ายหน้าแล้วบอกเซิร์ฟเวอร์ว่าอยู่หน้าไหน
  useEffect(() => {
    if (sock.current?.readyState === 1) sock.current.send(JSON.stringify({ t: "nav", path }));
  }, [path]);

  return null;
}
