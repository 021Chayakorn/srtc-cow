import "server-only";
import { query, one, tx } from "./db";
import type { PoolClient } from "pg";

export type CatalogItemRow = {
  catalog_item_id: number;
  product_id: number;
  product_name: string;
  unit: string;
  unit_price: string;
  line_no: number;
  is_required: boolean;
  max_qty: number;
  note: string | null;
  size_kind: "NONE" | "LETTER" | "NUMBER" | "FREE_TEXT";
  size_required: boolean;
  sizes: string[];
};

export async function activeYear() {
  return one<{ id: number; year_be: number; label: string; hold_minutes: number; pickup_date: string | null }>(
    `SELECT id, year_be, label, hold_minutes, pickup_date FROM academic_year WHERE is_active LIMIT 1`,
  );
}

export async function orderingEnabled() {
  const setting = await one<{ value: { enabled?: boolean } }>(
    `SELECT value FROM app_setting WHERE key = 'ordering'`,
  );
  return setting?.value?.enabled !== false;
}

/** รายการของตามแผนกของนักเรียนคนนั้น */
export async function catalogForApplicant(applicantId: number) {
  const cat = await one<{ id: number; name_th: string; note: string | null }>(
    `SELECT c.id, c.name_th, c.note
       FROM applicant a
       JOIN catalog_department cd ON cd.department_id = a.department_id
       JOIN catalog c ON c.id = cd.catalog_id AND c.academic_year_id = a.academic_year_id AND c.is_active
      WHERE a.id = $1`,
    [applicantId],
  );
  if (!cat) return null;
  const items = await query<CatalogItemRow>(
    `SELECT ci.id AS catalog_item_id, p.id AS product_id, p.name_th AS product_name, p.unit,
            ci.unit_price, ci.line_no, ci.is_required, ci.max_qty, ci.note,
            p.size_kind, p.size_required,
            COALESCE(array_agg(ps.label ORDER BY ps.sort_order)
                     FILTER (WHERE ps.id IS NOT NULL AND ps.is_active), '{}') AS sizes
       FROM catalog_item ci
       JOIN product p ON p.id = ci.product_id AND p.is_active
       LEFT JOIN product_size ps ON ps.product_id = p.id
      WHERE ci.catalog_id = $1 AND ci.is_active
      GROUP BY ci.id, p.id
      ORDER BY ci.line_no`,
    [cat.id],
  );
  return { catalog: cat, items };
}

export type OrderFull = {
  id: number;
  order_no: string;
  status: string;
  total_amount: string;
  payment_choice: "TRANSFER" | "CASH" | null;
  expires_at: string | null;
  created_at: string;
  paid_at: string | null;
  picked_up_at: string | null;
  applicant_id: number;
  applicant_code: string;
  full_name: string;
  phone: string | null;
  dept_name: string | null;
  level_name: string | null;
  catalog_name: string;
  pickup_date: string | null;
  receipt_no: string | null;
  payment_status: string | null;
  payment_method: string | null;
  cash_received: string | null;
  cash_change: string | null;
  slip_file_id: string | null;
};

export async function orderByNo(orderNo: string) {
  return one<OrderFull>(
    `SELECT o.id, o.order_no, o.status::text, o.total_amount, o.payment_choice::text,
            o.expires_at, o.created_at, o.paid_at, o.picked_up_at,
            a.id AS applicant_id, a.applicant_code, a.full_name, a.phone,
            d.name_th AS dept_name, l.name_th AS level_name,
            c.name_th AS catalog_name, ay.pickup_date,
            r.receipt_no, p.status::text AS payment_status, p.method::text AS payment_method,
            p.cash_received, p.cash_change,
            p.slip_file_id::text
       FROM "order" o
       JOIN applicant a ON a.id = o.applicant_id
       LEFT JOIN department d ON d.id = a.department_id
       LEFT JOIN education_level l ON l.id = a.level_id
       JOIN catalog c ON c.id = o.catalog_id
       JOIN academic_year ay ON ay.id = o.academic_year_id
       LEFT JOIN receipt r ON r.order_id = o.id AND r.void_at IS NULL
       LEFT JOIN LATERAL (
         SELECT * FROM payment WHERE order_id = o.id ORDER BY
           CASE status WHEN 'APPROVED' THEN 0 WHEN 'PENDING' THEN 1 ELSE 2 END, created_at DESC LIMIT 1
       ) p ON true
      WHERE o.order_no = $1`,
    [orderNo],
  );
}

export async function orderItems(orderId: number) {
  return query<{
    id: number;
    catalog_item_id: number | null;
    product_name: string;
    size_label: string | null;
    qty: number;
    unit_price: string;
    line_total: string;
    issued_qty: number;
  }>(
    `SELECT id, catalog_item_id, product_name, size_label, qty, unit_price, line_total, issued_qty
       FROM order_item WHERE order_id = $1 ORDER BY id`,
    [orderId],
  );
}

/** ออเดอร์ที่ยังมีผลของนักเรียนคนนี้ */
/** ใบสั่งจองที่ยังไม่ได้ชำระ (มีได้ทีละ 1 ใบ) */
export async function activeOrderOf(applicantId: number) {
  return one<{ order_no: string; status: string }>(
    `SELECT order_no, status::text FROM "order"
      WHERE applicant_id = $1 AND status IN ('DRAFT','PENDING_PAYMENT','SLIP_REVIEW')
      ORDER BY id DESC LIMIT 1`,
    [applicantId],
  );
}

/** ใบสั่งจองทุกใบของผู้สั่ง (ไม่รวมที่ยกเลิก) — ใหม่สุดก่อน */
export async function applicantOrders(applicantId: number) {
  return query<{ order_no: string; status: string; total_amount: string; created_at: string }>(
    `SELECT order_no, status::text, total_amount, created_at FROM "order"
      WHERE applicant_id = $1 AND status <> 'CANCELLED'
      ORDER BY id DESC`,
    [applicantId],
  );
}

export type CartLine = { catalogItemId: number; qty: number; size: string | null };

export async function createOrder(applicantId: number, lines: CartLine[]) {
  if (!lines.length) throw new Error("ไม่มีรายการสั่งจอง");
  return tx(async (c: PoolClient) => {
    const { rows: ar } = await c.query(
      `SELECT a.id, a.academic_year_id, a.phone, cd.catalog_id, ay.hold_minutes
         FROM applicant a
         JOIN academic_year ay ON ay.id = a.academic_year_id AND ay.is_active
         JOIN catalog_department cd ON cd.department_id = a.department_id
         JOIN catalog cc ON cc.id = cd.catalog_id AND cc.academic_year_id = a.academic_year_id
        WHERE a.id = $1 FOR UPDATE OF a`,
      [applicantId],
    );
    const app = ar[0];
    if (!app) throw new Error("ไม่พบข้อมูลผู้สั่งจอง หรือยังไม่ได้กำหนดแผนกวิชา");

    // สั่งเพิ่มได้เป็นบิลใหม่ แต่ต้องไม่มีบิลที่ยังไม่ได้ชำระค้างอยู่ (ให้แก้ไขบิลเดิมแทน)
    const { rows: existing } = await c.query(
      `SELECT order_no FROM "order"
        WHERE applicant_id = $1 AND status IN ('DRAFT','PENDING_PAYMENT','SLIP_REVIEW')`,
      [applicantId],
    );
    if (existing.length)
      throw new Error(`มีใบสั่งจอง ${existing[0].order_no} ที่ยังไม่ได้ชำระอยู่ กรุณาแก้ไขหรือชำระใบนั้นก่อน`);

    const { rows: nr } = await c.query(`SELECT next_doc_no($1,'ORDER') AS no`, [app.academic_year_id]);
    const { rows: or } = await c.query(
      `INSERT INTO "order" (order_no, academic_year_id, applicant_id, catalog_id, status, contact_phone, expires_at)
       VALUES ($1,$2,$3,$4,'PENDING_PAYMENT',$5, now() + ($6 || ' minutes')::interval)
       RETURNING id, order_no`,
      [nr[0].no, app.academic_year_id, applicantId, app.catalog_id, app.phone, app.hold_minutes],
    );
    const order = or[0];
    await insertLines(c, order.id, app.catalog_id, lines);
    await assertRequiredIncluded(c, applicantId, app.catalog_id, lines);
    return order.order_no as string;
  });
}

/**
 * รายการที่แอดมินตั้งว่า "บังคับซื้อ" ต้องอยู่ในใบสั่งจองใบแรกของนักเรียนเสมอ
 * (ถ้าเคยชำระใบที่มีของบังคับครบแล้ว การสั่งเพิ่มรอบหลังไม่ต้องบังคับซ้ำ)
 */
async function assertRequiredIncluded(
  c: PoolClient, applicantId: number, catalogId: number, lines: CartLine[],
) {
  const { rows: req } = await c.query(
    `SELECT ci.id, p.name_th
       FROM catalog_item ci JOIN product p ON p.id = ci.product_id
      WHERE ci.catalog_id = $1 AND ci.is_active AND ci.is_required`,
    [catalogId],
  );
  if (!req.length) return;

  const { rows: paid } = await c.query(
    `SELECT 1 FROM "order" WHERE applicant_id = $1 AND status IN ('PAID','PICKED_UP') LIMIT 1`,
    [applicantId],
  );
  if (paid.length) return; // เคยชำระแล้ว ไม่บังคับซ้ำ

  const chosen = new Set(lines.map((l) => l.catalogItemId));
  const missing = req.filter((r: { id: number }) => !chosen.has(r.id));
  if (missing.length)
    throw new Error(
      `ต้องสั่งรายการบังคับซื้อให้ครบก่อน: ${missing.map((m: { name_th: string }) => m.name_th).join(", ")}`,
    );
}

/** ตรวจและบันทึกรายการสินค้าลงใบสั่งจอง (ยอดรวมคำนวณด้วย trigger) */
async function insertLines(c: PoolClient, orderId: number, catalogId: number, lines: CartLine[]) {
  const seen = new Set<number>();
  for (const l of lines) {
    if (seen.has(l.catalogItemId)) throw new Error("มีรายการซ้ำในใบสั่งจอง");
    seen.add(l.catalogItemId);
    const { rows: ir } = await c.query(
      `SELECT ci.id, ci.unit_price, ci.max_qty, p.id AS product_id, p.name_th, p.size_required,
              COALESCE(array_agg(ps.label) FILTER (WHERE ps.id IS NOT NULL), '{}') AS sizes
         FROM catalog_item ci
         JOIN product p ON p.id = ci.product_id
         LEFT JOIN product_size ps ON ps.product_id = p.id AND ps.is_active
        WHERE ci.id = $1 AND ci.catalog_id = $2 AND ci.is_active
        GROUP BY ci.id, p.id`,
      [l.catalogItemId, catalogId],
    );
    const it = ir[0];
    if (!it) throw new Error("มีรายการที่ไม่อยู่ในใบสั่งจองของแผนกนี้");
    if (l.qty < 1 || l.qty > it.max_qty) throw new Error(`จำนวนของ "${it.name_th}" ไม่ถูกต้อง`);
    if (it.size_required && !l.size) throw new Error(`กรุณาเลือกไซซ์ของ "${it.name_th}"`);
    if (l.size && it.sizes.length && !it.sizes.includes(l.size))
      throw new Error(`ไซซ์ของ "${it.name_th}" ไม่ถูกต้อง`);

    await c.query(
      `INSERT INTO order_item (order_id, catalog_item_id, product_id, product_name, size_label, qty, unit_price)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [orderId, it.id, it.product_id, it.name_th, l.size, l.qty, it.unit_price],
    );
  }
}

/** แก้ไขรายการในใบสั่งจอง — ทำได้เฉพาะใบของตัวเองที่ยังไม่ได้ชำระ/ยังไม่ได้ส่งสลิป */
export async function updateOrderLines(applicantId: number, orderNo: string, lines: CartLine[]) {
  if (!lines.length) throw new Error("ไม่มีรายการสั่งจอง");
  return tx(async (c: PoolClient) => {
    const { rows } = await c.query(
      `SELECT id, catalog_id, applicant_id, status::text FROM "order" WHERE order_no = $1 FOR UPDATE`,
      [orderNo],
    );
    const o = rows[0];
    if (!o || String(o.applicant_id) !== String(applicantId)) throw new Error("ไม่พบใบสั่งจองนี้");
    if (o.status !== "PENDING_PAYMENT")
      throw new Error(
        o.status === "SLIP_REVIEW"
          ? "ส่งสลิปแล้ว แก้ไขรายการไม่ได้ ถ้าต้องการสั่งเพิ่มให้รอตรวจสลิปแล้วเปิดบิลใหม่"
          : "ใบสั่งจองนี้ชำระแล้ว แก้ไขรายการไม่ได้ ถ้าต้องการสั่งเพิ่มให้เปิดบิลใหม่",
      );
    await c.query(`DELETE FROM order_item WHERE order_id = $1`, [o.id]);
    await insertLines(c, o.id, o.catalog_id, lines);
    // QR พร้อมเพย์สร้างจากยอดปัจจุบันทุกครั้งที่เปิดหน้า จึงตรงกับยอดใหม่เอง
    await c.query(`UPDATE "order" SET updated_at = now() WHERE id = $1`, [o.id]);
    return orderNo;
  });
}

/** ออกใบเสร็จเมื่อชำระครบ (idempotent) */
export async function issueReceipt(c: PoolClient, orderId: number, paymentId: number, staffId: number | null) {
  const { rows: ex } = await c.query(`SELECT receipt_no FROM receipt WHERE order_id = $1 AND void_at IS NULL`, [orderId]);
  if (ex.length) return ex[0].receipt_no as string;
  const { rows: o } = await c.query(`SELECT academic_year_id, total_amount FROM "order" WHERE id = $1`, [orderId]);
  const { rows: n } = await c.query(`SELECT next_doc_no($1,'RECEIPT') AS no`, [o[0].academic_year_id]);
  await c.query(
    `INSERT INTO receipt (order_id, payment_id, receipt_no, amount, issued_by) VALUES ($1,$2,$3,$4,$5)`,
    [orderId, paymentId, n[0].no, o[0].total_amount, staffId],
  );
  return n[0].no as string;
}

/** ประวัติการจ่ายของของใบสั่งจอง (แต่ละครั้งจ่ายอะไรไปกี่ชิ้น) */
export async function pickupHistory(orderId: number) {
  return query<{
    id: number;
    scanned_at: string;
    is_partial: boolean;
    note: string | null;
    staff_name: string | null;
    items: { name: string; size: string | null; qty: number }[];
  }>(
    `SELECT pk.id, pk.scanned_at, pk.is_partial, pk.note, s.full_name AS staff_name,
            COALESCE(json_agg(json_build_object('name', oi.product_name, 'size', oi.size_label, 'qty', pi.qty)
                     ORDER BY oi.id) FILTER (WHERE pi.id IS NOT NULL), '[]') AS items
       FROM pickup pk
       LEFT JOIN staff_user s ON s.id = pk.staff_id
       LEFT JOIN pickup_item pi ON pi.pickup_id = pk.id
       LEFT JOIN order_item oi ON oi.id = pi.order_item_id
      WHERE pk.order_id = $1
      GROUP BY pk.id, s.full_name
      ORDER BY pk.scanned_at DESC`,
    [orderId],
  );
}
