import { searchApplicants } from "@/lib/applicant-search";
import { headers } from "next/headers";

/** จำกัดจำนวนครั้งต่อ IP กันการไล่ดูดรายชื่อทั้งหมด */
const hits = new Map<string, { n: number; until: number }>();
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 40;

function allow(ip: string) {
  const now = Date.now();
  const cur = hits.get(ip);
  if (!cur || cur.until < now) {
    hits.set(ip, { n: 1, until: now + WINDOW_MS });
    if (hits.size > 5000) hits.clear();
    return true;
  }
  cur.n += 1;
  return cur.n <= MAX_PER_WINDOW;
}

export async function GET(req: Request) {
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || "local";
  if (!allow(ip)) {
    return Response.json({ error: "ค้นหาถี่เกินไป กรุณารอสักครู่" }, { status: 429 });
  }

  const q = new URL(req.url).searchParams.get("q") ?? "";
  if (q.trim().length < 2) return Response.json({ items: [] });

  const items = await searchApplicants(q, 8);
  return Response.json(
    { items },
    { headers: { "cache-control": "no-store" } },
  );
}
