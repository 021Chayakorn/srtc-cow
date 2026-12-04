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
    product_name: string;
    size_label: string | null;
    qty: number;
    unit_price: string;
    line_total: string;
  }>(
    `SELECT id, product_name, size_label, qty, unit_price, line_total
       FROM order_item WHERE order_id = $1 ORDER BY id`,
    [orderId],
  );
}

/** ออเดอร์ที่ยังมีผลของนักเรียนคนนี้ */
export async function activeOrderOf(applicantId: number) {
  return one<{ order_no: string; status: string }>(
    `SELECT order_no, status::text FROM "order"
      WHERE applicant_id = $1 AND status IN ('DRAFT','PENDING_PAYMENT','SLIP_REVIEW','PAID')
      ORDER BY id DESC LIMIT 1`,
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

    const { rows: existing } = await c.query(
      `SELECT order_no FROM "order"
        WHERE applicant_id = $1 AND status IN ('DRAFT','PENDING_PAYMENT','SLIP_REVIEW','PAID')`,
      [applicantId],
    );
    if (existing.length) throw new Error(`มีใบสั่งจองที่ยังไม่เสร็จอยู่แล้ว (${existing[0].order_no})`);

    const { rows: nr } = await c.query(`SELECT next_doc_no($1,'ORDER') AS no`, [app.academic_year_id]);
    const { rows: or } = await c.query(
      `INSERT INTO "order" (order_no, academic_year_id, applicant_id, catalog_id, status, contact_phone, expires_at)
       VALUES ($1,$2,$3,$4,'PENDING_PAYMENT',$5, now() + ($6 || ' minutes')::interval)
       RETURNING id, order_no`,
      [nr[0].no, app.academic_year_id, applicantId, app.catalog_id, app.phone, app.hold_minutes],
    );
    const order = or[0];

    for (const l of lines) {
      const { rows: ir } = await c.query(
        `SELECT ci.id, ci.unit_price, ci.max_qty, p.id AS product_id, p.name_th, p.size_required,
                COALESCE(array_agg(ps.label) FILTER (WHERE ps.id IS NOT NULL), '{}') AS sizes
           FROM catalog_item ci
           JOIN product p ON p.id = ci.product_id
           LEFT JOIN product_size ps ON ps.product_id = p.id AND ps.is_active
          WHERE ci.id = $1 AND ci.catalog_id = $2 AND ci.is_active
          GROUP BY ci.id, p.id`,
        [l.catalogItemId, app.catalog_id],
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
        [order.id, it.id, it.product_id, it.name_th, l.size, l.qty, it.unit_price],
      );
    }
    return order.order_no as string;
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
