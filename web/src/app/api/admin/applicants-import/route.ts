import { revalidatePath } from "next/cache";
import { requireStaff, audit } from "@/lib/auth";
import { readXlsx, parseApplicants } from "@/lib/xlsx";
import { importApplicants } from "@/lib/applicant-admin";
import { sameOrigin } from "@/lib/same-origin";

const MAX_BYTES = 10 * 1024 * 1024;

export async function POST(req: Request) {
  if (!sameOrigin(req)) return Response.json({ error: "forbidden origin" }, { status: 403 });
  let me;
  try {
    me = await requireStaff(["ADMIN"]);
  } catch {
    return Response.json({ error: "ไม่มีสิทธิ์" }, { status: 403 });
  }

  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File) || !file.size) return Response.json({ error: "กรุณาเลือกไฟล์ Excel" }, { status: 400 });
  if (file.size > MAX_BYTES) return Response.json({ error: "ไฟล์ใหญ่เกิน 10 MB" }, { status: 400 });
  if (!/\.xlsx$/i.test(file.name))
    return Response.json({ error: "รองรับเฉพาะไฟล์ .xlsx (ถ้าเป็น .xls ให้เปิดแล้วบันทึกเป็น .xlsx ก่อน)" }, { status: 400 });

  let parsed;
  try {
    parsed = parseApplicants(readXlsx(Buffer.from(await file.arrayBuffer())));
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "อ่านไฟล์ไม่ได้" }, { status: 400 });
  }
  if (!parsed.rows.length)
    return Response.json(
      { error: "ไม่พบรายชื่อในไฟล์ (ต้องมีคอลัมน์: ลำดับ | รหัสผู้สมัคร | ชื่อ-นามสกุล | หมายเหตุ)" },
      { status: 400 },
    );

  const roundInput = String(form.get("round") ?? "").trim();
  try {
    const result = await importApplicants(parsed.rows, {
      fileName: file.name,
      round: roundInput || parsed.round,
      staffId: me.staffId,
    });
    await audit("APPLICANT_IMPORT", {
      staffId: me.staffId,
      data: { file: file.name, ...result, noDepartment: result.noDepartment.length },
    });
    revalidatePath("/admin", "layout");
    return Response.json({ ...result, fileYearBe: parsed.yearBe, round: roundInput || parsed.round });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "นำเข้าไม่สำเร็จ" }, { status: 500 });
  }
}
