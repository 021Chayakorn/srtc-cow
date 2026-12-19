import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import { pool, query, one } from "@/lib/db";
import { catalogForApplicant, createOrder, issueReceipt } from "@/lib/orders";
import { resetTestData, getSeededApplicants } from "./db-helper";

/** ตะกร้าที่รายการบังคับซื้อครบ */
async function cartFor(applicantId: number) {
  const cat = await catalogForApplicant(applicantId);
  const first = cat!.items[0];
  return cat!.items
    .filter((i) => i.is_required || i.catalog_item_id === first.catalog_item_id)
    .map((i) => ({
      catalogItemId: i.catalog_item_id,
      qty: 1,
      size: i.size_required ? i.sizes[0] : null,
    }));
}

describe("ความถูกต้องเมื่อมีคนใช้พร้อมกัน", () => {
  beforeAll(async () => {
    await resetTestData();
  });
  beforeEach(async () => {
    await resetTestData();
  });
  afterAll(async () => {
    await pool.end();
  });

  it("สั่งจองพร้อมกัน 100 คน เลขใบสั่งจองต้องไม่ซ้ำและไม่หาย", async () => {
    const apps = await getSeededApplicants(100);
    expect(apps.length).toBe(100);

    const carts = await Promise.all(apps.map((a) => cartFor(a.id)));
    const results = await Promise.allSettled(
      apps.map((a, i) => createOrder(a.id, carts[i])),
    );

    const ok = results.filter((r) => r.status === "fulfilled") as PromiseFulfilledResult<string>[];
    const failed = results.filter((r) => r.status === "rejected");
    expect(failed).toHaveLength(0);

    const numbers = ok.map((r) => r.value);
    expect(new Set(numbers).size).toBe(numbers.length); // ไม่ซ้ำ

    const rows = await query<{ n: number }>(`SELECT count(*)::int AS n FROM "order"`);
    expect(rows[0].n).toBe(100); // ไม่หาย

    const dup = await query<{ order_no: string }>(
      `SELECT order_no FROM "order" GROUP BY order_no HAVING count(*) > 1`,
    );
    expect(dup).toHaveLength(0);
  }, 120_000);

  it("คนเดิมกดสั่งซ้ำพร้อมกัน 10 ครั้ง ต้องได้ใบเดียว", async () => {
    const [app] = await getSeededApplicants(1);
    const cart = await cartFor(app.id);

    const results = await Promise.allSettled(
      Array.from({ length: 10 }, () => createOrder(app.id, cart)),
    );
    const ok = results.filter((r) => r.status === "fulfilled");
    expect(ok).toHaveLength(1);

    const rows = await query<{ n: number }>(
      `SELECT count(*)::int AS n FROM "order" WHERE applicant_id = $1`, [app.id],
    );
    expect(rows[0].n).toBe(1);
  }, 60_000);

  it("ออกใบเสร็จพร้อมกันหลายใบ เลขใบเสร็จต้องไม่ซ้ำ", async () => {
    const apps = await getSeededApplicants(30);
    const carts = await Promise.all(apps.map((a) => cartFor(a.id)));
    const orderNos = await Promise.all(apps.map((a, i) => createOrder(a.id, carts[i])));
    expect(orderNos).toHaveLength(30);

    const orders = await query<{ id: number }>(`SELECT id::int FROM "order" ORDER BY id`);
    const payments = await Promise.all(
      orders.map((o) =>
        one<{ id: number }>(
          `INSERT INTO payment (order_id, method, amount, status)
           SELECT id, 'CASH', total_amount, 'PENDING' FROM "order" WHERE id = $1
           RETURNING id::int`,
          [o.id],
        ),
      ),
    );

    const receipts = await Promise.all(
      orders.map((o, i) =>
        pool.connect().then(async (c) => {
          try {
            await c.query("BEGIN");
            const no = await issueReceipt(c, o.id, payments[i]!.id, 1);
            await c.query("COMMIT");
            return no;
          } catch (e) {
            await c.query("ROLLBACK");
            throw e;
          } finally {
            c.release();
          }
        }),
      ),
    );

    expect(new Set(receipts).size).toBe(receipts.length);
    const dup = await query(
      `SELECT receipt_no FROM receipt GROUP BY receipt_no HAVING count(*) > 1`,
    );
    expect(dup).toHaveLength(0);
  }, 120_000);

  it("จำนวนผิดปกติ (0 ติดลบ มากเกิน) และของนอกแผนก ต้องถูกปฏิเสธ ไม่มีใบค้าง", async () => {
    const [app] = await getSeededApplicants(1);
    const cart = await cartFor(app.id);
    const target = cart[0].catalogItemId;

    for (const qty of [0, -5, 999999]) {
      await expect(
        createOrder(app.id, [{ ...cart[0], qty }]),
      ).rejects.toThrow();
    }
    // รายการที่ไม่ได้อยู่ในแผนกของนักเรียน
    const foreign = await one<{ id: number }>(
      `SELECT ci.id::int FROM catalog_item ci
        WHERE ci.catalog_id <> (SELECT catalog_id FROM catalog_department cd
                                 JOIN applicant a ON a.department_id = cd.department_id
                                WHERE a.id = $1 LIMIT 1)
        LIMIT 1`,
      [app.id],
    );
    await expect(
      createOrder(app.id, [{ catalogItemId: foreign!.id, qty: 1, size: null }]),
    ).rejects.toThrow();

    const rows = await query<{ n: number }>(`SELECT count(*)::int AS n FROM "order"`);
    expect(rows[0].n).toBe(0);
    const items = await query<{ n: number }>(`SELECT count(*)::int AS n FROM order_item`);
    expect(items[0].n).toBe(0);
  }, 60_000);

  it("ยอดในใบสั่งจองต้องตรงกับผลรวมรายการที่ฐานข้อมูลคำนวณ", async () => {
    const apps = await getSeededApplicants(5);
    for (const a of apps) {
      const cart = await cartFor(a.id);
      const no = await createOrder(a.id, cart);
      const row = await one<{ total: string; sum: string }>(
        `SELECT o.total_amount AS total, COALESCE(sum(oi.line_total), 0) AS sum
           FROM "order" o LEFT JOIN order_item oi ON oi.order_id = o.id
          WHERE o.order_no = $1 GROUP BY o.total_amount`,
        [no],
      );
      expect(Number(row!.total)).toBe(Number(row!.sum));
    }
  }, 60_000);
});
