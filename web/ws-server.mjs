// เซิร์ฟเวอร์ WebSocket สำหรับหน้า dev — ส่งสถานะระบบแบบเรียลไทม์
import { WebSocketServer } from "ws";
import pg from "pg";

const PORT = Number(process.env.WS_PORT ?? 3001);
const DB = process.env.DATABASE_URL ?? "postgres://srtc:srtc_dev_password@localhost:5432/srtc";
const TICK_MS = Number(process.env.WS_TICK_MS ?? 2000);

const pool = new pg.Pool({ connectionString: DB, max: 4, options: "-c search_path=srtc,public" });
const wss = new WebSocketServer({ port: PORT, path: "/ws" });
const started = Date.now();

/**
 * presence: ทุกหน้าของเว็บจะต่อ WebSocket เข้ามาตัวหนึ่ง
 * จึงนับได้ว่า "ตอนนี้มีกี่คนเปิดเว็บอยู่" รวมคนที่เปิดค้างไว้เฉย ๆ (idle) ด้วย
 * - active  = ขยับ/กด/เลื่อนจอ ภายใน 60 วินาทีล่าสุด
 * - idle    = เปิดหน้าไว้แต่ไม่มีการเคลื่อนไหวเกิน 60 วินาที
 * - hidden  = สลับแท็บไปทำอย่างอื่น แต่ยังไม่ปิดหน้า
 */
const ACTIVE_MS = 60_000;
const peers = new Map(); // socket -> { role, path, since, lastMove, visible, dev }

function presence() {
  const now = Date.now();
  const byRole = { applicant: 0, staff: 0, guest: 0 };
  const byPage = new Map();
  let active = 0, idle = 0, hidden = 0, devViewers = 0;

  for (const p of peers.values()) {
    byRole[p.role] = (byRole[p.role] ?? 0) + 1;
    byPage.set(p.path, (byPage.get(p.path) ?? 0) + 1);
    if (!p.visible) hidden += 1;
    else if (now - p.lastMove <= ACTIVE_MS) active += 1;
    else idle += 1;
    if (p.dev) devViewers += 1;
  }

  return {
    online: peers.size,
    active,
    idle,
    hidden,
    devViewers,
    byRole,
    byPage: [...byPage.entries()]
      .map(([path, n]) => ({ path, n }))
      .sort((a, b) => b.n - a.n)
      .slice(0, 8),
  };
}

async function snapshot() {
  const q = async (sql, params = []) => (await pool.query(sql, params)).rows;
  const [users, orders, mode, recent, dbStat] = await Promise.all([
    q(`SELECT
         count(*) FILTER (WHERE actor='APPLICANT')::int AS applicants,
         count(*) FILTER (WHERE actor='STAFF')::int     AS staff,
         count(*) FILTER (WHERE last_seen > now() - interval '5 minutes')::int AS active5m
       FROM (
         SELECT actor, GREATEST(created_at, created_at) AS last_seen
           FROM auth_session
          WHERE revoked_at IS NULL AND expires_at > now()
       ) s`),
    q(`SELECT
         count(*)::int AS total,
         count(*) FILTER (WHERE status='PENDING_PAYMENT')::int AS pending,
         count(*) FILTER (WHERE status='SLIP_REVIEW')::int     AS slip_review,
         count(*) FILTER (WHERE status='PAID')::int            AS paid,
         count(*) FILTER (WHERE status='PICKED_UP')::int       AS picked_up,
         count(*) FILTER (WHERE created_at > now() - interval '1 hour')::int AS last_hour,
         COALESCE(SUM(total_amount) FILTER (WHERE status IN ('PAID','PICKED_UP')),0)::float AS revenue
       FROM "order"`),
    q(`SELECT key, value FROM app_setting WHERE key IN ('mode','ordering','transfer','name_search')`),
    q(`SELECT action, created_at FROM audit_log ORDER BY created_at DESC LIMIT 8`),
    q(`SELECT numbackends::int AS connections,
              pg_database_size(current_database())::float AS size_bytes,
              current_database() AS name
         FROM pg_stat_database WHERE datname = current_database()`),
  ]);

  const settings = Object.fromEntries(mode.map((r) => [r.key, r.value]));
  const mem = process.memoryUsage();
  return {
    at: new Date().toISOString(),
    presence: presence(),                      // คนที่เปิดเว็บอยู่จริง ณ ตอนนี้
    viewers: presence().devViewers,            // คนที่เปิดหน้า dev
    sessions: users[0] ?? {},                  // เซสชันที่ยังไม่หมดอายุ
    orders: orders[0] ?? {},
    settings,
    db: dbStat[0] ?? {},
    recent,
    server: {
      uptime_sec: Math.round((Date.now() - started) / 1000),
      rss_mb: +(mem.rss / 1048576).toFixed(1),
      heap_mb: +(mem.heapUsed / 1048576).toFixed(1),
      node: process.version,
      host: process.env.HOSTNAME ?? "web",
    },
  };
}

async function broadcast() {
  const watchers = [...peers.entries()].filter(([s, p]) => p.dev && s.readyState === 1);
  if (watchers.length === 0) return; // ไม่มีใครดูหน้า dev ก็ไม่ต้องถามฐานข้อมูล
  let payload;
  try {
    payload = JSON.stringify({ ok: true, ...(await snapshot()) });
  } catch (e) {
    payload = JSON.stringify({ ok: false, error: String(e?.message ?? e) });
  }
  for (const [s] of watchers) s.send(payload);
}

wss.on("connection", async (socket, req) => {
  const url = new URL(req.url ?? "/ws", "http://x");
  const role = ["applicant", "staff"].includes(url.searchParams.get("role") ?? "")
    ? url.searchParams.get("role")
    : "guest";
  const peer = {
    role,
    path: (url.searchParams.get("path") ?? "/").slice(0, 80),
    since: Date.now(),
    lastMove: Date.now(),
    visible: true,
    dev: url.searchParams.get("dev") === "1",
  };
  peers.set(socket, peer);

  socket.on("message", (raw) => {
    let m;
    try {
      m = JSON.parse(raw.toString());
    } catch {
      return;
    }
    if (m.t === "move") peer.lastMove = Date.now();                       // มีการเคลื่อนไหว
    if (m.t === "nav" && typeof m.path === "string") peer.path = m.path.slice(0, 80);
    if (m.t === "vis") peer.visible = !!m.visible;
    if (m.t === "ping") peer.lastSeen = Date.now();
  });

  socket.on("close", () => peers.delete(socket));
  socket.on("error", () => peers.delete(socket));

  // ส่งข้อมูลเต็มให้เฉพาะหน้า dev (หน้าอื่นต่อไว้เพื่อให้นับจำนวนเท่านั้น)
  if (peer.dev) {
    try {
      socket.send(JSON.stringify({ ok: true, ...(await snapshot()) }));
    } catch {}
  }
});

setInterval(broadcast, TICK_MS);
console.log(`[ws] listening on :${PORT}/ws`);
