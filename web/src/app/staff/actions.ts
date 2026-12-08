"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { staffLogin, staffLogout, requireStaff, audit } from "@/lib/auth";
import { tx, query } from "@/lib/db";
import { issueReceipt } from "@/lib/orders";

export async function staffLoginAction(_prev: unknown, form: FormData) {
  const u = String(form.get("username") ?? "").trim();
  const p = String(form.get("password") ?? "");
  if (!u || !p) return { error: "กรอกชื่อผู้ใช้และรหัสผ่าน" };
  let s;
  try {
    s = await staffLogin(u, p);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "เข้าสู่ระบบไม่สำเร็จ" };
  }
  if (!s) return { error: "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง" };
  redirect("/staff");
}

export async function staffLogoutAction() {
  await staffLogout();
  redirect("/staff/login");
}

/** อนุมัติสลิป — ครู / การเงิน / แอดมิน */
export async function approveSlipAction(form: FormData) {
  const me = await requireStaff(["ADMIN", "TEACHER", "FINANCE"]);
  const paymentId = Number(form.get("paymentId"));
  const receiptNo = await tx(async (c) => {
    const { rows } = await c.query(
      `SELECT p.id, p.order_id, o.status::text FROM payment p JOIN "order" o ON o.id = p.order_id
        WHERE p.id = $1 AND p.status = 'PENDING' FOR UPDATE OF p`,
      [paymentId],
    );
    if (!rows.length) return null;
    const p = rows[0];
    await c.query(`UPDATE payment SET status='APPROVED', reviewed_by=$2, reviewed_at=now() WHERE id=$1`, [
      p.id,
      me.staffId,
    ]);
    await c.query(
      `UPDATE "order" SET status='PAID', paid_at=now(), updated_at=now() WHERE id=$1 AND status <> 'PICKED_UP'`,
      [p.order_id],
    );
    return issueReceipt(c, p.order_id, p.id, me.staffId);
  });
  await audit("SLIP_APPROVE", { staffId: me.staffId, entity: "payment", entityId: paymentId, data: { receiptNo } });
  revalidatePath("/staff");
  revalidatePath("/admin/slips");
}

/** ปฏิเสธสลิป — กลับไปสถานะรอชำระ */
export async function rejectSlipAction(form: FormData) {
  const me = await requireStaff(["ADMIN", "TEACHER", "FINANCE"]);
  const paymentId = Number(form.get("paymentId"));
  const reason = String(form.get("reason") ?? "").trim() || "สลิปไม่ถูกต้อง";
  await tx(async (c) => {
    const { rows } = await c.query(`SELECT order_id FROM payment WHERE id=$1 AND status='PENDING'`, [paymentId]);
    if (!rows.length) return;
    await c.query(
      `UPDATE payment SET status='REJECTED', reviewed_by=$2, reviewed_at=now(), reject_reason=$3 WHERE id=$1`,
      [paymentId, me.staffId, reason],
    );
    await c.query(`UPDATE "order" SET status='PENDING_PAYMENT', updated_at=now() WHERE id=$1`, [rows[0].order_id]);
  });
  await audit("SLIP_REJECT", { staffId: me.staffId, entity: "payment", entityId: paymentId, data: { reason } });
  revalidatePath("/staff");
  revalidatePath("/admin/slips");
}

/** ยืนยันรับเงินสด — การเงิน / แอดมิน */
export async function confirmCashAction(form: FormData) {
  const me = await requireStaff(["ADMIN", "FINANCE"]);
  const orderId = Number(form.get("orderId"));
  const receiptNo = await tx(async (c) => {
    const { rows: o } = await c.query(
      `SELECT id, total_amount, status::text FROM "order" WHERE id=$1 FOR UPDATE`,
      [orderId],
    );
    if (!o.length || !["PENDING_PAYMENT", "SLIP_REVIEW"].includes(o[0].status)) return null;

    const { rows: cs } = await c.query(
      `INSERT INTO cash_session (staff_id, status)
       SELECT $1,'OPEN' WHERE NOT EXISTS (SELECT 1 FROM cash_session WHERE staff_id=$1 AND status='OPEN')
       RETURNING id`,
      [me.staffId],
    );
    const sessionId =
      cs[0]?.id ??
      (await c.query(`SELECT id FROM cash_session WHERE staff_id=$1 AND status='OPEN'`, [me.staffId])).rows[0].id;

    await c.query(`UPDATE payment SET status='VOID' WHERE order_id=$1 AND status='PENDING'`, [orderId]);
    const { rows: pay } = await c.query(
      `INSERT INTO payment (order_id, method, status, amount, cash_session_id, received_by, received_at)
       VALUES ($1,'CASH','APPROVED',$2,$3,$4, now()) RETURNING id`,
      [orderId, o[0].total_amount, sessionId, me.staffId],
    );
    await c.query(`UPDATE cash_session SET expected_total = expected_total + $2 WHERE id=$1`, [
      sessionId,
      o[0].total_amount,
    ]);
    await c.query(`UPDATE "order" SET status='PAID', paid_at=now(), payment_choice='CASH', updated_at=now() WHERE id=$1`, [
      orderId,
    ]);
    return issueReceipt(c, orderId, pay[0].id, me.staffId);
  });
  await audit("CASH_CONFIRM", { staffId: me.staffId, entity: "order", entityId: orderId, data: { receiptNo } });
  revalidatePath("/admin/orders");
  revalidatePath("/admin/cash");
}

/** จ่ายของ (สแกน QR แล้วกดรับของ) */
export async function markPickedUpAction(form: FormData) {
  const me = await requireStaff(["ADMIN", "ISSUER"]);
  const orderId = Number(form.get("orderId"));
  await tx(async (c) => {
    const { rows } = await c.query(`SELECT status::text FROM "order" WHERE id=$1 FOR UPDATE`, [orderId]);
    if (rows[0]?.status !== "PAID") return;
    await c.query(`INSERT INTO pickup (order_id, staff_id) VALUES ($1,$2)`, [orderId, me.staffId]);
    await c.query(`UPDATE "order" SET status='PICKED_UP', picked_up_at=now(), updated_at=now() WHERE id=$1`, [orderId]);
  });
  await audit("PICKUP", { staffId: me.staffId, entity: "order", entityId: orderId });
  revalidatePath("/admin/orders");
}

export async function closeCashSessionAction(form: FormData) {
  const me = await requireStaff(["ADMIN", "FINANCE"]);
  const id = Number(form.get("sessionId"));
  const counted = Number(form.get("counted") ?? 0);
  await query(
    `UPDATE cash_session SET status='CLOSED', closed_at=now(), counted_total=$2, note=$3
      WHERE id=$1 AND staff_id = ANY($4::int[]) AND status='OPEN'`,
    [id, counted, String(form.get("note") ?? "").trim() || null, [me.staffId]],
  );
  await audit("CASH_SESSION_CLOSE", { staffId: me.staffId, entity: "cash_session", entityId: id });
  revalidatePath("/admin/cash");
}
