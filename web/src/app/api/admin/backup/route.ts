import { spawn } from "node:child_process";
import { requireStaff, audit } from "@/lib/auth";
import { query } from "@/lib/db";

const DSN = process.env.DATABASE_URL ?? "postgres://srtc:srtc_dev_password@localhost:5432/srtc";

export async function GET(req: Request) {
  let me;
  try {
    me = await requireStaff(["ADMIN"]);
  } catch {
    return new Response("forbidden", { status: 403 });
  }
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");

  if (new URL(req.url).searchParams.get("format") === "csv") {
    const rows = await query<Record<string, unknown>>(
      `SELECT o.order_no, o.status::text, a.applicant_code, a.full_name, d.code AS dept_code, d.name_th AS dept_name,
              oi.product_name, oi.size_label, oi.qty, oi.unit_price, oi.line_total, o.created_at, o.paid_at
         FROM "order" o JOIN applicant a ON a.id=o.applicant_id
         LEFT JOIN department d ON d.id=a.department_id
         JOIN order_item oi ON oi.order_id=o.id
        ORDER BY d.code, a.full_name, oi.id`,
    );
    const head = Object.keys(rows[0] ?? { order_no: "" });
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const csv = "﻿" + [head.join(","), ...rows.map((r) => head.map((h) => esc(r[h])).join(","))].join("\n");
    await audit("BACKUP_DOWNLOAD", { staffId: me.staffId, data: { format: "csv", rows: rows.length } });
    return new Response(csv, {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="srtc-orders-${stamp}.csv"`,
      },
    });
  }

  const child = spawn("pg_dump", ["--clean", "--if-exists", "--no-owner", "--no-privileges", DSN]);
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let err = "";
      child.stdout.on("data", (c: Buffer) => controller.enqueue(new Uint8Array(c)));
      child.stderr.on("data", (c: Buffer) => (err += c.toString()));
      child.on("error", () => {
        controller.enqueue(new TextEncoder().encode("-- ไม่พบคำสั่ง pg_dump บนเซิร์ฟเวอร์\n"));
        controller.close();
      });
      child.on("close", (code) => {
        if (code !== 0 && err) controller.enqueue(new TextEncoder().encode(`-- pg_dump error: ${err}\n`));
        controller.close();
      });
    },
    cancel() {
      child.kill();
    },
  });

  await audit("BACKUP_DOWNLOAD", { staffId: me.staffId, data: { format: "sql" } });
  return new Response(stream, {
    headers: {
      "content-type": "application/sql; charset=utf-8",
      "content-disposition": `attachment; filename="srtc-backup-${stamp}.sql"`,
    },
  });
}
