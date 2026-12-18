"use server";

import { backWith, guard, guardState } from "@/lib/safe-action";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { staffLogin, staffLogout, requireStaff, audit } from "@/lib/auth";
import { tx, query } from "@/lib/db";
import { issueReceipt } from "@/lib/orders";

export const staffLoginAction = guardState(async function staffLoginAction(_prev: unknown, form: FormData) {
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
});

export async function staffLogoutAction() {
  await staffLogout();
  redirect("/staff/login");
}

/** อนุมัติสลิป — ครู / การเงิน / แอดมิน */
export const approveSlipAction = guard(async function approveSlipAction(form: FormData) {
  const me = await requireStaff(["ADMIN", "TEACHER", "FINANCE"]);
  const paymentId = Number(form.get("paymentId"));
  const done = await tx(async (c) => {
    const { rows } = await c.query(
      `SELECT p.id, p.order_id, o.order_no, o.status::text FROM payment p JOIN "order" o ON o.id = p.order_id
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
    return { receiptNo: await issueReceipt(c, p.order_id, p.id, me.staffId), orderNo: p.order_no as string };
  });
  await audit("SLIP_APPROVE", { staffId: me.staffId, entity: "payment", entityId: paymentId, data: { receiptNo: done?.receiptNo } });
  revalidatePath("/staff");
  revalidatePath("/admin/slips");
  // กลับหน้าเดิมพร้อมปุ่ม "พิมพ์ใบเสร็จ"
  if (done) redirect(await backWith({ receipt: done.orderNo }));
});

/** ปฏิเสธสลิป — กลับไปสถานะรอชำระ */
export const rejectSlipAction = guard(async function rejectSlipAction(form: FormData) {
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
});

/** ยืนยันรับเงินสด — การเงิน / แอดมิน */
export const confirmCashAction = guard(async function confirmCashAction(form: FormData) {
  const me = await requireStaff(["ADMIN", "FINANCE"]);
  const orderId = Number(form.get("orderId"));
  // เงินที่รับมาจากผู้ชำระ (ไม่กรอกก็ได้ = รับพอดี ไม่มีทอน)
  const receivedRaw = String(form.get("received") ?? "").replace(/,/g, "").trim();
  const received = receivedRaw ? Number(receivedRaw) : null;
  if (received !== null && (!Number.isFinite(received) || received < 0))
    throw new Error("จำนวนเงินที่รับมาไม่ถูกต้อง");

  const cash = await tx(async (c) => {
    const { rows: o } = await c.query(
      `SELECT id, order_no, total_amount, status::text FROM "order" WHERE id=$1 FOR UPDATE`,
      [orderId],
    );
    if (!o.length || !["PENDING_PAYMENT", "SLIP_REVIEW"].includes(o[0].status)) return null;

    const due = Number(o[0].total_amount);
    if (received !== null && received < due)
      throw new Error(`เงินที่รับมา ${received.toFixed(2)} บาท น้อยกว่ายอดที่ต้องชำระ ${due.toFixed(2)} บาท`);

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
      `INSERT INTO payment (order_id, method, status, amount, cash_session_id, received_by, received_at, cash_received)
       VALUES ($1,'CASH','APPROVED',$2,$3,$4, now(), $5) RETURNING id, cash_received, cash_change`,
      [orderId, o[0].total_amount, sessionId, me.staffId, received],
    );
    await c.query(`UPDATE cash_session SET expected_total = expected_total + $2 WHERE id=$1`, [
      sessionId,
      o[0].total_amount,
    ]);
    await c.query(`UPDATE "order" SET status='PAID', paid_at=now(), payment_choice='CASH', updated_at=now() WHERE id=$1`, [
      orderId,
    ]);
    return {
      receiptNo: await issueReceipt(c, orderId, pay[0].id, me.staffId),
      orderNo: o[0].order_no as string,
      received: pay[0].cash_received as string | null,
      change: pay[0].cash_change as string | null,
    };
  });
  await audit("CASH_CONFIRM", {
    staffId: me.staffId,
    entity: "order",
    entityId: orderId,
    data: { receiptNo: cash?.receiptNo, received: cash?.received, change: cash?.change },
  });
  revalidatePath("/admin/orders");
  revalidatePath("/admin/cash");
  if (cash)
    redirect(
      await backWith(
        Number(cash.change ?? 0) > 0
          ? { receipt: cash.orderNo, change: String(cash.change) }
          : { receipt: cash.orderNo },
      ),
    );
});

/** จ่ายของ (สแกน QR แล้วกดรับของ) */
/**
 * จ่ายของ — ผู้จ่ายของ / แอดมิน
 * กรอกจำนวนที่จ่ายจริงต่อรายการ (give_<itemId>) ถ้าของบางอย่างไม่มีก็จ่ายเท่าที่มี
 * ใบสั่งจองจะเป็น "รับของแล้ว" เมื่อจ่ายครบทุกชิ้น ไม่ครบจะยังค้างไว้ให้ตามจ่ายต่อได้
 * all=1 = จ่ายที่เหลือทั้งหมด
 */
export const issueItemsAction = guard(async function issueItemsAction(form: FormData) {
  const me = await requireStaff(["ADMIN", "ISSUER"]);
  const orderId = Number(form.get("orderId"));
  const all = form.get("all") === "1";
  const note = String(form.get("note") ?? "").trim().slice(0, 300) || null;
  const result = await tx(async (c) => {
    const { rows: ord } = await c.query(`SELECT order_no, status::text FROM "order" WHERE id=$1 FOR UPDATE`, [orderId]);
    if (!ord.length) throw new Error("ไม่พบใบสั่งจอง");
    if (ord[0].status === "PICKED_UP") throw new Error("ใบสั่งจองนี้จ่ายของครบแล้ว");
    if (ord[0].status !== "PAID") throw new Error("ใบสั่งจองนี้ยังไม่ได้ชำระเงิน จ่ายของไม่ได้");
    const { rows: items } = await c.query<{ id: number; qty: number; issued_qty: number }>(
      `SELECT id, qty, issued_qty FROM order_item WHERE order_id=$1 ORDER BY id FOR UPDATE`,
      [orderId],
    );
    const give = items.map((i) => {
      const left = i.qty - i.issued_qty;
      const want = all ? left : Math.floor(Number(form.get(`give_${i.id}`) ?? 0));
      if (!Number.isFinite(want) || want < 0) throw new Error("จำนวนที่จ่ายไม่ถูกต้อง");
      if (want > left) throw new Error("จำนวนที่จ่ายมากกว่าที่ค้างอยู่");
      return { id: i.id, n: want, leftAfter: left - want };
    });
    const total = give.reduce((s, g) => s + g.n, 0);
    if (total === 0) throw new Error("ยังไม่ได้ระบุของที่จะจ่าย (ใส่จำนวนอย่างน้อย 1 ชิ้น)");
    const remaining = give.reduce((s, g) => s + g.leftAfter, 0);
    const { rows: pk } = await c.query(
      `INSERT INTO pickup (order_id, staff_id, is_partial, note) VALUES ($1,$2,$3,$4) RETURNING id`,
      [orderId, me.staffId, remaining > 0, note],
    );
    for (const g of give) {
      if (!g.n) continue;
      await c.query(`INSERT INTO pickup_item (pickup_id, order_item_id, qty) VALUES ($1,$2,$3)`, [pk[0].id, g.id, g.n]);
      await c.query(`UPDATE order_item SET issued_qty = issued_qty + $2 WHERE id=$1`, [g.id, g.n]);
    }
    if (remaining === 0)
      await c.query(`UPDATE "order" SET status='PICKED_UP', picked_up_at=now(), updated_at=now() WHERE id=$1`, [orderId]);
    return { orderNo: ord[0].order_no as string, total, remaining };
  });
  await audit("PICKUP", { staffId: me.staffId, entity: "order", entityId: orderId, data: { issued: result.total, remaining: result.remaining } });
  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${result.orderNo}`);
  revalidatePath(`/staff/orders/${result.orderNo}`);
  revalidatePath(`/o/${result.orderNo}`);
});

/** (ใช้กับปุ่มเดิม) จ่ายของที่เหลือทั้งหมด */
export const markPickedUpAction = guard(async function markPickedUpAction(form: FormData) {
  form.set("all", "1");
  await issueItemsAction(form);
});

export const closeCashSessionAction = guard(async function closeCashSessionAction(form: FormData) {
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
});
