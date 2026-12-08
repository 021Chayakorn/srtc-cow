import { getApplicant, getStaff } from "@/lib/auth";
import { readUpload } from "@/lib/files";
import { one } from "@/lib/db";

export async function GET(_req: Request, ctx: RouteContext<"/api/file/[id]">) {
  const { id } = await ctx.params;
  const staff = await getStaff();
  const me = await getApplicant();
  if (!staff && !me) return new Response("unauthorized", { status: 401 });

  // ผู้สมัครเปิดดูได้เฉพาะสลิปของตัวเอง
  if (!staff && me) {
    const owned = await one(
      `SELECT 1 FROM payment p JOIN "order" o ON o.id = p.order_id
        WHERE p.slip_file_id = $1 AND o.applicant_id = $2`,
      [id, me.applicantId],
    );
    if (!owned) return new Response("forbidden", { status: 403 });
  }

  const f = await readUpload(id);
  if (!f) return new Response("not found", { status: 404 });
  return new Response(new Uint8Array(f.data), {
    headers: {
      "content-type": f.mime_type,
      "cache-control": "private, max-age=60",
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; sandbox",
    },
  });
}
