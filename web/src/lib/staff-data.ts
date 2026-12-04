import "server-only";
import { query, one } from "./db";

export type OrderRow = {
  id: number;
  order_no: string;
  status: string;
  total_amount: string;
  created_at: string;
  paid_at: string | null;
  applicant_code: string;
  full_name: string;
  phone: string | null;
  dept_code: string | null;
  dept_name: string | null;
  level_name: string | null;
  payment_method: string | null;
  receipt_no: string | null;
  is_paid: boolean;
};

/** คิวสลิปที่รอตรวจ */
export async function slipQueue() {
  return query<{
    payment_id: number;
    order_id: number;
    order_no: string;
    amount: string;
    created_at: string;
    slip_file_id: string;
    slip_ref_no: string | null;
    applicant_code: string;
    full_name: string;
    dept_name: string | null;
    level_name: string | null;
  }>(
    `SELECT p.id AS payment_id, o.id AS order_id, o.order_no, p.amount, p.created_at,
            p.slip_file_id::text, p.slip_ref_no,
            a.applicant_code, a.full_name, d.name_th AS dept_name, l.name_th AS level_name
       FROM payment p
       JOIN "order" o ON o.id = p.order_id
       JOIN applicant a ON a.id = o.applicant_id
       LEFT JOIN department d ON d.id = a.department_id
       LEFT JOIN education_level l ON l.id = a.level_id
      WHERE p.status = 'PENDING' AND p.method = 'TRANSFER'
      ORDER BY p.created_at`,
  );
}

/** ตารางออเดอร์ กรองตามแผนก/สถานะ/คำค้น */
export async function orderTable(opts: {
  departmentId?: number | null;
  status?: string | null;
  q?: string | null;
  limit?: number;
}) {
  const { departmentId = null, status = null, q = null, limit = 500 } = opts;
  return query<OrderRow>(
    `SELECT o.id, o.order_no, o.status::text, o.total_amount, o.created_at, o.paid_at,
            a.applicant_code, a.full_name, a.phone,
            d.code AS dept_code, d.name_th AS dept_name, l.name_th AS level_name,
            pay.method::text AS payment_method, r.receipt_no,
            (o.status IN ('PAID','PICKED_UP')) AS is_paid
       FROM "order" o
       JOIN applicant a ON a.id = o.applicant_id
       LEFT JOIN department d ON d.id = a.department_id
       LEFT JOIN education_level l ON l.id = a.level_id
       LEFT JOIN receipt r ON r.order_id = o.id AND r.void_at IS NULL
       LEFT JOIN LATERAL (
          SELECT method FROM payment WHERE order_id = o.id AND status='APPROVED' LIMIT 1
       ) pay ON true
      WHERE ($1::int IS NULL OR a.department_id = $1)
        AND ($2::text IS NULL OR o.status::text = $2)
        AND ($3::text IS NULL OR a.full_name ILIKE '%'||$3||'%' OR a.applicant_code ILIKE $3||'%'
             OR o.order_no ILIKE '%'||$3||'%')
      ORDER BY d.code NULLS LAST, a.full_name
      LIMIT $4`,
    [departmentId, status, q, limit],
  );
}

/** นักเรียนทั้งแผนก พร้อมสถานะสั่งจอง (รวมคนที่ยังไม่สั่ง) */
export async function applicantTable(opts: { departmentId?: number | null; q?: string | null; limit?: number }) {
  const { departmentId = null, q = null, limit = 1000 } = opts;
  return query<{
    applicant_id: number;
    applicant_code: string;
    full_name: string;
    phone: string | null;
    dept_code: string | null;
    dept_name: string | null;
    level_name: string | null;
    order_no: string | null;
    status: string | null;
    total_amount: string | null;
    is_paid: boolean;
  }>(
    `SELECT a.id AS applicant_id, a.applicant_code, a.full_name, a.phone,
            d.code AS dept_code, d.name_th AS dept_name, l.name_th AS level_name,
            o.order_no, o.status::text, o.total_amount,
            COALESCE(o.status IN ('PAID','PICKED_UP'), false) AS is_paid
       FROM applicant a
       LEFT JOIN department d ON d.id = a.department_id
       LEFT JOIN education_level l ON l.id = a.level_id
       LEFT JOIN LATERAL (
         SELECT * FROM "order" WHERE applicant_id = a.id AND status <> 'CANCELLED'
         ORDER BY id DESC LIMIT 1
       ) o ON true
      WHERE a.is_active
        AND ($1::int IS NULL OR a.department_id = $1)
        AND ($2::text IS NULL OR a.full_name ILIKE '%'||$2||'%' OR a.applicant_code ILIKE $2||'%')
      ORDER BY d.code NULLS LAST, a.full_name
      LIMIT $3`,
    [departmentId, q, limit],
  );
}

export async function departments() {
  return query<{ id: number; code: string; name_th: string; level_name: string }>(
    `SELECT d.id, d.code, d.name_th, l.name_th AS level_name
       FROM department d JOIN education_level l ON l.id = d.level_id
      ORDER BY d.code`,
  );
}

export async function dashboard() {
  const sum = await one<{
    orders: number;
    paid_orders: number;
    pending: number;
    slip_review: number;
    cancelled: number;
    picked_up: number;
    revenue: string;
    pending_amount: string;
    applicants: number;
    ordered_applicants: number;
  }>(
    `SELECT count(*) FILTER (WHERE o.id IS NOT NULL)::int AS orders,
            count(*) FILTER (WHERE o.status IN ('PAID','PICKED_UP'))::int AS paid_orders,
            count(*) FILTER (WHERE o.status = 'PENDING_PAYMENT')::int AS pending,
            count(*) FILTER (WHERE o.status = 'SLIP_REVIEW')::int AS slip_review,
            count(*) FILTER (WHERE o.status = 'CANCELLED')::int AS cancelled,
            count(*) FILTER (WHERE o.status = 'PICKED_UP')::int AS picked_up,
            COALESCE(SUM(o.total_amount) FILTER (WHERE o.status IN ('PAID','PICKED_UP')),0) AS revenue,
            COALESCE(SUM(o.total_amount) FILTER (WHERE o.status IN ('PENDING_PAYMENT','SLIP_REVIEW')),0) AS pending_amount,
            (SELECT count(*)::int FROM applicant WHERE is_active) AS applicants,
            (SELECT count(DISTINCT applicant_id)::int FROM "order" WHERE status <> 'CANCELLED') AS ordered_applicants
       FROM "order" o`,
  );

  const byMethod = await query<{ method: string; cnt: number; amount: string }>(
    `SELECT p.method::text, count(*)::int AS cnt, COALESCE(SUM(p.amount),0) AS amount
       FROM payment p WHERE p.status = 'APPROVED' GROUP BY p.method`,
  );

  const byDept = await query<{
    dept_code: string | null;
    dept_name: string | null;
    applicants: number;
    orders: number;
    paid: number;
    revenue: string;
  }>(
    `SELECT d.code AS dept_code, d.name_th AS dept_name,
            count(DISTINCT a.id)::int AS applicants,
            count(DISTINCT o.id) FILTER (WHERE o.status <> 'CANCELLED')::int AS orders,
            count(DISTINCT o.id) FILTER (WHERE o.status IN ('PAID','PICKED_UP'))::int AS paid,
            COALESCE(SUM(o.total_amount) FILTER (WHERE o.status IN ('PAID','PICKED_UP')),0) AS revenue
       FROM department d
       LEFT JOIN applicant a ON a.department_id = d.id AND a.is_active
       LEFT JOIN "order" o ON o.applicant_id = a.id
      GROUP BY d.code, d.name_th ORDER BY d.code`,
  );

  const topProducts = await query<{ product_name: string; qty: number; amount: string }>(
    `SELECT oi.product_name, SUM(oi.qty)::int AS qty, SUM(oi.line_total) AS amount
       FROM order_item oi JOIN "order" o ON o.id = oi.order_id
      WHERE o.status IN ('PAID','PICKED_UP')
      GROUP BY oi.product_name ORDER BY amount DESC LIMIT 10`,
  );

  const sizeReport = await query<{
    dept_name: string | null;
    product_name: string;
    size_label: string;
    qty_total: number;
    qty_paid: number;
  }>(
    `SELECT dept_name, product_name, size_label, qty_total::int, COALESCE(qty_paid,0)::int AS qty_paid
       FROM v_report_size_by_department
      ORDER BY dept_name, product_name, size_label`,
  );

  const daily = await query<{ d: string; cnt: number; amount: string }>(
    `SELECT to_char(date_trunc('day', paid_at), 'YYYY-MM-DD') AS d,
            count(*)::int AS cnt, SUM(total_amount) AS amount
       FROM "order" WHERE paid_at IS NOT NULL
      GROUP BY 1 ORDER BY 1 DESC LIMIT 14`,
  );

  // งานที่ต้องทำตอนนี้
  const todo = await one<{
    slips: number; cash_waiting: number; expiring: number; ready_pickup: number; cash_open: number;
  }>(
    `SELECT (SELECT count(*) FROM payment WHERE status='PENDING' AND method='TRANSFER')::int AS slips,
            (SELECT count(*) FROM "order" WHERE status='PENDING_PAYMENT' AND payment_choice='CASH')::int AS cash_waiting,
            (SELECT count(*) FROM "order" WHERE status='PENDING_PAYMENT' AND expires_at < now() + interval '24 hours')::int AS expiring,
            (SELECT count(*) FROM "order" WHERE status='PAID')::int AS ready_pickup,
            (SELECT count(*) FROM cash_session WHERE status='OPEN')::int AS cash_open`,
  );

  return { sum: sum!, todo: todo!, byMethod, byDept, topProducts, sizeReport, daily };
}
