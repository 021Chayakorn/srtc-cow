// เซิร์ฟเวอร์ WebSocket สำหรับหน้า dev — ส่งสถานะระบบแบบเรียลไทม์
import { WebSocketServer } from "ws";
import pg from "pg";

const PORT = Number(process.env.WS_PORT ?? 3001);
const DB = process.env.DATABASE_URL ?? "postgres://srtc:srtc_dev_password@localhost:5432/srtc";
const TICK_MS = Number(process.env.WS_TICK_MS ?? 2000);

const pool = new pg.Pool({ connectionString: DB, max: 4, options: "-c search_path=srtc,public" });
const wss = new WebSocketServer({ port: PORT, path: "/ws" });
const started = Date.now();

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
    viewers: wss.clients.size,                 // คนที่เปิดหน้า dev อยู่ตอนนี้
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
  if (wss.clients.size === 0) return;
  let payload;
  try {
    payload = JSON.stringify({ ok: true, ...(await snapshot()) });
  } catch (e) {
    payload = JSON.stringify({ ok: false, error: String(e?.message ?? e) });
  }
  for (const c of wss.clients) if (c.readyState === 1) c.send(payload);
}

wss.on("connection", async (socket) => {
  try {
    socket.send(JSON.stringify({ ok: true, ...(await snapshot()) }));
  } catch {}
  socket.on("error", () => {});
});

setInterval(broadcast, TICK_MS);
console.log(`[ws] listening on :${PORT}/ws`);
