import { revalidatePath } from "next/cache";
import { requireStaff, audit } from "@/lib/auth";
import { resetAllData } from "@/lib/applicant-admin";
import { sameOrigin } from "@/lib/same-origin";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return Response.json({ error: "forbidden origin" }, { status: 403 });
  let me;
  try {
    me = await requireStaff(["ADMIN"]);
  } catch {
    return Response.json({ error: "ไม่มีสิทธิ์" }, { status: 403 });
  }
  const form = await req.formData();
  if (String(form.get("confirm") ?? "").trim() !== "RESET")
    return Response.json({ error: "ต้องพิมพ์ RESET เพื่อยืนยัน" }, { status: 400 });

  try {
    const counts = await resetAllData();
    await audit("RESET_ALL", { staffId: me.staffId, data: counts });
    revalidatePath("/", "layout");
    return Response.json(counts);
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "รีเซ็ตไม่สำเร็จ" }, { status: 500 });
  }
}
