"use server";

import { guard, guardState } from "@/lib/safe-action";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { applicantLogin, applicantLogout, getApplicant, audit } from "@/lib/auth";
import { createOrder, orderByNo, orderingEnabled, updateOrderLines, type CartLine } from "@/lib/orders";
import { one, query, tx } from "@/lib/db";
import { saveUpload } from "@/lib/files";

export const loginAction = guardState(async function loginAction(_prev: unknown, form: FormData) {
  const code = String(form.get("code") ?? "").trim();
  const phone = String(form.get("phone") ?? "").trim();
  if (!code) return { error: "กรุณากรอกรหัสผู้สมัคร" };
  if (!phone) return { error: "กรุณากรอกเบอร์โทรติดต่อ" };
  const phoneDigits = phone.replace(/\D/g, "");
  if (!/^0\d{8,9}$/.test(phoneDigits) || /[^\d\s-]/.test(phone))
    return { error: "เบอร์โทรไม่ถูกต้อง กรุณากรอกตัวเลข 9–10 หลัก ขึ้นต้นด้วย 0 เช่น 0812345678" };
  let a;
  try {
    a = await applicantLogin(code, phoneDigits);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "เข้าสู่ระบบไม่สำเร็จ" };
  }
  if (!a) return { error: "ไม่พบรหัสผู้สมัครนี้ในรายชื่อ กรุณาติดต่องานสหการ" };
  if (!a.department_id) return { error: "ยังไม่ได้กำหนดแผนกวิชาของนักเรียน กรุณาติดต่องานสหการ" };
  redirect("/shop");
});

export async function logoutAction() {
  await applicantLogout();
  redirect("/");
}

export const placeOrderAction = guardState(async function placeOrderAction(_prev: unknown, form: FormData) {
  const me = await getApplicant();
  if (!me) return { error: "หมดเวลาใช้งาน กรุณากรอกรหัสใหม่" };
  if (!(await orderingEnabled())) return { error: "ขณะนี้ปิดรับสั่งจองแล้ว" };
  let lines: CartLine[];
  try {
    lines = JSON.parse(String(form.get("cart") ?? "[]"));
  } catch {
    return { error: "ข้อมูลรายการไม่ถูกต้อง" };
  }
  lines = lines.filter((l) => l && l.qty > 0);
  if (!lines.length) return { error: "กรุณาเลือกอย่างน้อย 1 รายการ" };

  // บังคับมีเบอร์โทร (ผู้ที่เข้าระบบไว้ก่อนเปลี่ยนกฎต้องออกแล้วเข้าใหม่พร้อมกรอกเบอร์)
  const ph = await query<{ phone: string | null }>(`SELECT phone FROM applicant WHERE id=$1`, [me.applicantId]);
  if (!ph[0]?.phone?.trim())
    return { error: "ยังไม่มีเบอร์โทรติดต่อ กรุณาออกจากระบบ แล้วเข้าใหม่พร้อมกรอกเบอร์โทร" };

  const editNo = String(form.get("editOrderNo") ?? "").trim();
  let orderNo: string;
  try {
    orderNo = editNo
      ? await updateOrderLines(me.applicantId, editNo, lines)
      : await createOrder(me.applicantId, lines);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "บันทึกไม่สำเร็จ" };
  }
  await audit(editNo ? "ORDER_EDIT" : "ORDER_CREATE", {
    applicantId: me.applicantId,
    entity: "order",
    entityId: orderNo,
    data: editNo ? { lines } : undefined,
  });
  revalidatePath(`/o/${orderNo}`);
  redirect(`/o/${orderNo}`);
});

export const choosePaymentAction = guard(async function choosePaymentAction(form: FormData) {
  const me = await getApplicant();
  const orderNo = String(form.get("orderNo"));
  let method = String(form.get("method")) === "CASH" ? "CASH" : "TRANSFER";
  if (method === "TRANSFER") {
    const t = await one<{ value: { enabled?: boolean } }>(
      `SELECT value FROM app_setting WHERE key = 'transfer'`,
    );
    if (t?.value?.enabled === false) method = "CASH"; // ปิดรับโอนอยู่
  }
  const o = await orderByNo(orderNo);
  if (!me || !o || o.applicant_id !== me.applicantId) return;
  await query(`UPDATE "order" SET payment_choice = $2, updated_at = now() WHERE id = $1 AND status = 'PENDING_PAYMENT'`, [
    o.id,
    method,
  ]);
  revalidatePath(`/o/${orderNo}`);
});

export const uploadSlipAction = guardState(async function uploadSlipAction(_prev: unknown, form: FormData) {
  const me = await getApplicant();
  const orderNo = String(form.get("orderNo"));
  const o = await orderByNo(orderNo);
  if (!me || !o || o.applicant_id !== me.applicantId) return { error: "ไม่มีสิทธิ์ทำรายการนี้" };
  if (!["PENDING_PAYMENT", "SLIP_REVIEW"].includes(o.status)) return { error: "ใบสั่งจองนี้ไม่อยู่ในขั้นตอนชำระเงิน" };

  const file = form.get("slip");
  if (!(file instanceof File) || !file.size) return { error: "กรุณาเลือกรูปสลิปก่อน" };

  let fileId: string;
  try {
    fileId = await saveUpload(file);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "อัปโหลดไม่สำเร็จ" };
  }

  await tx(async (c) => {
    await c.query(`UPDATE payment SET status = 'VOID' WHERE order_id = $1 AND status = 'PENDING'`, [o.id]);
    await c.query(
      `INSERT INTO payment (order_id, method, status, amount, slip_file_id, slip_ref_no, transferred_at)
       VALUES ($1,'TRANSFER','PENDING',$2,$3,$4, now())`,
      [o.id, o.total_amount, fileId, String(form.get("ref") ?? "").trim() || null],
    );
    await c.query(`UPDATE "order" SET status = 'SLIP_REVIEW', payment_choice='TRANSFER', updated_at = now() WHERE id = $1`, [o.id]);
  });
  await audit("SLIP_UPLOAD", { applicantId: me.applicantId, entity: "order", entityId: o.order_no });
  revalidatePath(`/o/${orderNo}`);
  return { ok: true };
});

export const cancelOrderAction = guard(async function cancelOrderAction(form: FormData) {
  const me = await getApplicant();
  const orderNo = String(form.get("orderNo"));
  const o = await orderByNo(orderNo);
  if (!me || !o || o.applicant_id !== me.applicantId) return;
  if (!["PENDING_PAYMENT", "SLIP_REVIEW"].includes(o.status)) return;
  await query(
    `UPDATE "order" SET status='CANCELLED', cancelled_at=now(), cancel_reason='ผู้สั่งจองยกเลิกเอง', updated_at=now()
      WHERE id = $1`,
    [o.id],
  );
  await audit("ORDER_CANCEL_SELF", { applicantId: me.applicantId, entity: "order", entityId: o.order_no });
  redirect("/shop");
});
