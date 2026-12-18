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

/** คิวสลิปที่รอตรวจ (แบ่งหน้า + ค้นหาชื่อ/รหัส/เลขใบสั่งจอง) พร้อมเช็กสลิปซ้ำในคำสั่งเดียว */
export async function slipQueue(opts: { q?: string | null; page?: number; pageSize?: number } = {}) {
  const { q = null, pageSize = 20 } = opts;
  const where = `p.status = 'PENDING' AND p.method = 'TRANSFER'
       AND ($1::text IS NULL OR a.full_name ILIKE '%' || $1 || '%' OR a.applicant_code LIKE $1 || '%' OR o.order_no LIKE '%' || $1 || '%')`;
  const from = `FROM payment p
       JOIN "order" o ON o.id = p.order_id
       JOIN applicant a ON a.id = o.applicant_id`;
  const totalRow = await query<{ n: number }>(`SELECT count(*)::int AS n ${from} WHERE ${where}`, [q]);
  const total = totalRow[0]?.n ?? 0;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(Math.max(1, opts.page ?? 1), pages);
  const rows = await query<{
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
    duplicates: string[];
  }>(
    `SELECT p.id AS payment_id, o.id AS order_id, o.order_no, p.amount, p.created_at,
            p.slip_file_id::text, p.slip_ref_no,
            a.applicant_code, a.full_name, d.name_th AS dept_name, l.name_th AS level_name,
            COALESCE((
              SELECT array_agg(DISTINCT o2.order_no)
                FROM upload_file f
                JOIN upload_file g ON g.sha256 = f.sha256 AND g.id <> f.id
                JOIN payment p2 ON p2.slip_file_id = g.id AND p2.status <> 'VOID'
                JOIN "order" o2 ON o2.id = p2.order_id AND o2.id <> o.id
               WHERE f.id = p.slip_file_id
            ), '{}') AS duplicates
       ${from}
       LEFT JOIN department d ON d.id = a.department_id
       LEFT JOIN education_level l ON l.id = a.level_id
      WHERE ${where}
      ORDER BY p.created_at
      LIMIT $2 OFFSET $3`,
    [q, pageSize, (page - 1) * pageSize],
  );
  return { rows, total, page, pages, pageSize };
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
            EXISTS (SELECT 1 FROM "order" po WHERE po.applicant_id = a.id AND po.status IN ('PAID','PICKED_UP')) AS is_paid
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

export type ApplicantListRow = {
  applicant_id: number;
  applicant_code: string;
  full_name: string;
  phone: string | null;
  department_id: number | null;
  level_id: number | null;
  dept_code: string | null;
  dept_name: string | null;
  level_name: string | null;
  order_no: string | null;
  status: string | null;
  total_amount: string | null;
  is_paid: boolean;
};

export type ApplicantPage = {
  rows: ApplicantListRow[];
  total: number;
  page: number;
  pages: number;
  pageSize: number;
  /** จำนวนตามสถานะ (นับจากทุกแถวที่ตรงแผนก/คำค้น ไม่ขึ้นกับแท็บสถานะ) — key "" = ทั้งหมด, "NONE" = ยังไม่สั่ง */
  counts: Record<string, number>;
  paid: number;
  revenue: number;
};

/** รายชื่อนักเรียน + สถานะสั่งจอง แบบแบ่งหน้าฝั่งฐานข้อมูล (รองรับหลายพันคน) */
export async function applicantPage(opts: {
  departmentId?: number | null;
  q?: string | null;
  status?: string | null;
  page?: number;
  pageSize?: number;
}): Promise<ApplicantPage> {
  const { departmentId = null, q = null, status = null, pageSize = 50 } = opts;
  const base = `WITH base AS (
    SELECT a.id AS applicant_id, a.applicant_code, a.full_name, a.phone,
           a.department_id, COALESCE(d.level_id, a.level_id) AS level_id,
           d.code AS dept_code, d.name_th AS dept_name, l.name_th AS level_name,
           o.order_no,
           CASE WHEN o.status = 'PAID' AND EXISTS (SELECT 1 FROM order_item oi WHERE oi.order_id = o.id AND oi.issued_qty > 0)
                THEN 'PARTIAL' ELSE o.status::text END AS status,
           o.total_amount,
           EXISTS (SELECT 1 FROM "order" po WHERE po.applicant_id = a.id AND po.status IN ('PAID','PICKED_UP')) AS is_paid
      FROM applicant a
      LEFT JOIN department d ON d.id = a.department_id
      LEFT JOIN education_level l ON l.id = a.level_id
      LEFT JOIN LATERAL (
        SELECT * FROM "order" WHERE applicant_id = a.id AND status <> 'CANCELLED'
        ORDER BY id DESC LIMIT 1
      ) o ON true
     WHERE a.is_active
       AND ($1::int IS NULL OR a.department_id = $1)
       AND ($2::text IS NULL OR a.full_name ILIKE '%'||$2||'%' OR a.applicant_code LIKE $2||'%' OR o.order_no LIKE '%'||$2||'%'))`;

  const agg = await query<{ status: string | null; n: number; paid: number; revenue: string | null }>(
    `${base}
     SELECT status, count(*)::int AS n, count(*) FILTER (WHERE is_paid)::int AS paid,
            sum(total_amount) FILTER (WHERE is_paid) AS revenue
       FROM base GROUP BY status`,
    [departmentId, q],
  );
  const counts: Record<string, number> = { "": 0, NONE: 0 };
  let paid = 0;
  let revenue = 0;
  for (const r of agg) {
    counts[""] += r.n;
    counts[r.status ?? "NONE"] = (counts[r.status ?? "NONE"] ?? 0) + r.n;
    paid += r.paid;
    revenue += Number(r.revenue ?? 0);
  }
  const total = status ? (counts[status] ?? 0) : counts[""];
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(Math.max(1, opts.page ?? 1), pages);

  const rows = await query<ApplicantListRow>(
    `${base}
     SELECT * FROM base
      WHERE ($3::text IS NULL OR ($3 = 'NONE' AND status IS NULL) OR status = $3)
      ORDER BY dept_code NULLS LAST, full_name
      LIMIT $4 OFFSET $5`,
    [departmentId, q, status || null, pageSize, (page - 1) * pageSize],
  );
  return { rows, total, page, pages, pageSize, counts, paid, revenue };
}

export async function departments() {
  return query<{ id: number; code: string; name_th: string; level_id: number; level_name: string }>(
    `SELECT d.id, d.code, d.name_th, d.level_id, l.name_th AS level_name
       FROM department d JOIN education_level l ON l.id = d.level_id
      ORDER BY d.level_id, d.code`,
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
            -- นับเป็นรายคน (1 คนอาจมีหลายบิล)
            count(DISTINCT a.id) FILTER (WHERE o.status <> 'CANCELLED')::int AS orders,
            count(DISTINCT a.id) FILTER (WHERE o.status IN ('PAID','PICKED_UP'))::int AS paid,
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

/** ของที่ยังค้างจ่าย (เฉพาะใบที่ชำระแล้ว) แยกตามสินค้า/ไซซ์ — partialOnly = เฉพาะใบที่จ่ายไปบางส่วนแล้ว */
export async function outstandingItems(opts: { partialOnly?: boolean; departmentId?: number | null } = {}) {
  const { partialOnly = false, departmentId = null } = opts;
  return query<{ product_name: string; size_label: string | null; qty: number; orders: number }>(
    `SELECT oi.product_name, oi.size_label, SUM(oi.qty - oi.issued_qty)::int AS qty, COUNT(DISTINCT o.id)::int AS orders
       FROM "order" o
       JOIN order_item oi ON oi.order_id = o.id
       JOIN applicant a ON a.id = o.applicant_id
      WHERE o.status = 'PAID' AND oi.qty > oi.issued_qty
        AND ($1::int IS NULL OR a.department_id = $1)
        AND (NOT $2::bool OR EXISTS (SELECT 1 FROM order_item x WHERE x.order_id = o.id AND x.issued_qty > 0))
      GROUP BY oi.product_name, oi.size_label
      ORDER BY qty DESC, oi.product_name, oi.size_label`,
    [departmentId, partialOnly],
  );
}

/** รายการสินค้าที่แต่ละคนสั่ง (ใช้ในใบรายชื่อสำหรับพิมพ์) */
export async function orderItemsByApplicant(departmentId: number | null, q: string | null) {
  return query<{ applicant_id: number; product_name: string; size_label: string | null; qty: number }>(
    `SELECT o.applicant_id, oi.product_name, oi.size_label, oi.qty
       FROM order_item oi
       JOIN "order" o ON o.id = oi.order_id AND o.status <> 'CANCELLED'
       JOIN applicant a ON a.id = o.applicant_id
      WHERE a.is_active
        AND ($1::int IS NULL OR a.department_id = $1)
        AND ($2::text IS NULL OR a.full_name ILIKE '%'||$2||'%' OR a.applicant_code LIKE $2||'%')
      ORDER BY o.applicant_id, oi.id`,
    [departmentId, q],
  );
}

/** ใบเสร็จทั้งหมดของแผนก (สำหรับพิมพ์ยกแผนก คนละแผ่น) */
export async function receiptsForPrint(departmentId: number | null, q: string | null) {
  const orders = await query<{
    order_id: number;
    order_no: string;
    total_amount: string;
    full_name: string;
    applicant_code: string;
    dept_code: string | null;
    dept_name: string | null;
    level_name: string | null;
    pickup_date: string | null;
    payment_method: string | null;
    cash_received: string | null;
    cash_change: string | null;
    receipt_no: string;
    issued_at: string;
    amount: string;
    issued_by_name: string | null;
  }>(
    `SELECT o.id AS order_id, o.order_no, o.total_amount,
            a.full_name, a.applicant_code,
            d.code AS dept_code, d.name_th AS dept_name, l.name_th AS level_name,
            ay.pickup_date, pay.method::text AS payment_method,
            pay.cash_received, pay.cash_change,
            r.receipt_no, r.issued_at, r.amount, iss.full_name AS issued_by_name
       FROM receipt r
       JOIN "order" o ON o.id = r.order_id
       JOIN applicant a ON a.id = o.applicant_id
       LEFT JOIN department d ON d.id = a.department_id
       LEFT JOIN education_level l ON l.id = a.level_id
       JOIN academic_year ay ON ay.id = o.academic_year_id
       LEFT JOIN LATERAL (
         SELECT method, cash_received, cash_change FROM payment WHERE order_id = o.id AND status = 'APPROVED' LIMIT 1
       ) pay ON true
       LEFT JOIN staff_user iss ON iss.id = r.issued_by
      WHERE r.void_at IS NULL
        AND ($1::int IS NULL OR a.department_id = $1)
        AND ($2::text IS NULL OR a.full_name ILIKE '%'||$2||'%' OR a.applicant_code LIKE $2||'%'
             OR o.order_no LIKE '%'||$2||'%')
      ORDER BY d.code NULLS LAST, a.first_name, a.last_name, r.receipt_no`,
    [departmentId, q],
  );
  if (!orders.length) return [];

  const items = await query<{
    id: number; order_id: number; product_name: string; size_label: string | null;
    qty: number; line_total: string;
  }>(
    `SELECT id, order_id, product_name, size_label, qty, line_total
       FROM order_item WHERE order_id = ANY($1::bigint[]) ORDER BY id`,
    [orders.map((o) => o.order_id)],
  );
  const byOrder = new Map<number, typeof items>();
  for (const i of items) {
    const list = byOrder.get(i.order_id) ?? [];
    list.push(i);
    byOrder.set(i.order_id, list);
  }
  return orders.map((o) => ({ ...o, items: byOrder.get(o.order_id) ?? [] }));
}

export type CashRow = {
  order_id: number;
  order_no: string;
  amount: string;
  created_at: string;
  expires_at: string | null;
  applicant_code: string;
  full_name: string;
  phone: string | null;
  dept_name: string | null;
  level_name: string | null;
};

/** คิวรอรับเงินสด: คนที่เลือกจ่ายเงินสดแล้วยังไม่ได้มาจ่าย (แสดงคู่กับคิวตรวจสลิป) */
export async function cashQueue(opts: { q?: string | null; page?: number; pageSize?: number } = {}) {
  const { q = null, pageSize = 20 } = opts;
  const where = `o.status = 'PENDING_PAYMENT' AND o.payment_choice = 'CASH'
       AND ($1::text IS NULL OR a.full_name ILIKE '%' || $1 || '%' OR a.applicant_code LIKE $1 || '%' OR o.order_no LIKE '%' || $1 || '%')`;
  const from = `FROM "order" o JOIN applicant a ON a.id = o.applicant_id`;

  const totalRow = await query<{ n: number }>(`SELECT count(*)::int AS n ${from} WHERE ${where}`, [q]);
  const total = totalRow[0]?.n ?? 0;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(Math.max(1, opts.page ?? 1), pages);

  const rows = await query<CashRow>(
    `SELECT o.id AS order_id, o.order_no, o.total_amount AS amount, o.created_at, o.expires_at,
            a.applicant_code, a.full_name, a.phone,
            d.name_th AS dept_name, l.name_th AS level_name
       ${from}
       LEFT JOIN department d ON d.id = a.department_id
       LEFT JOIN education_level l ON l.id = a.level_id
      WHERE ${where}
      ORDER BY o.created_at
      LIMIT $2 OFFSET $3`,
    [q, pageSize, (page - 1) * pageSize],
  );
  return { rows, total, page, pages, pageSize };
}
