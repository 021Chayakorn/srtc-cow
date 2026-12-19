import { describe, it, expect, vi, beforeEach } from "vitest";
import type { PoolClient } from "pg";

vi.mock("./db", () => ({
  query: vi.fn(),
  one: vi.fn(),
  tx: vi.fn(),
  // ฐานข้อมูลสำรอง/หลัก ใช้ตอนตรวจสิทธิ์เจ้าหน้าที่ (คิวรีจริงถูก mock ไว้แล้ว)
  pool: { query: vi.fn().mockResolvedValue({ rows: [] }) },
  currentPool: vi.fn(),
  isTestMode: vi.fn().mockResolvedValue(false),
}));

import { query, one, tx } from "./db";
import {
  activeYear,
  catalogForApplicant,
  orderByNo,
  orderItems,
  activeOrderOf,
  createOrder,
  issueReceipt,
  orderingEnabled,
} from "./orders";

const mockQuery = vi.mocked(query);
const mockOne = vi.mocked(one);
const mockTx = vi.mocked(tx);

describe("orders", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("activeYear returns the active academic year", async () => {
    const year = { id: 1, year_be: 2569, label: "2569", hold_minutes: 60, pickup_date: null };
    mockOne.mockResolvedValueOnce(year);

    await expect(activeYear()).resolves.toEqual(year);
    expect(mockOne).toHaveBeenCalledTimes(1);
  });

  it("orderingEnabled defaults to on unless explicitly disabled", async () => {
    mockOne.mockResolvedValueOnce(null);
    await expect(orderingEnabled()).resolves.toBe(true);

    mockOne.mockResolvedValueOnce({ value: { enabled: false } });
    await expect(orderingEnabled()).resolves.toBe(false);
  });

  describe("catalogForApplicant", () => {
    it("returns null when no active catalog matches the applicant", async () => {
      mockOne.mockResolvedValueOnce(null);

      await expect(catalogForApplicant(10)).resolves.toBeNull();
      expect(mockQuery).not.toHaveBeenCalled();
    });

    it("returns catalog and items when found", async () => {
      const cat = { id: 3, name_th: "ชุดช่างยนต์", note: null };
      const items = [
        {
          catalog_item_id: 1,
          product_id: 2,
          product_name: "เสื้อช็อป",
          unit: "ตัว",
          unit_price: "350.00",
          line_no: 1,
          is_required: true,
          max_qty: 2,
          note: null,
          size_kind: "LETTER" as const,
          size_required: true,
          sizes: ["M", "L", "XL"],
        },
      ];
      mockOne.mockResolvedValueOnce(cat);
      mockQuery.mockResolvedValueOnce(items);

      await expect(catalogForApplicant(10)).resolves.toEqual({ catalog: cat, items });
      expect(mockOne).toHaveBeenCalledWith(expect.any(String), [10]);
      expect(mockQuery).toHaveBeenCalledWith(expect.any(String), [3]);
    });
  });

  it("orderByNo, orderItems, and activeOrderOf forward parameters to db helpers", async () => {
    mockOne.mockResolvedValueOnce({ id: 5, order_no: "ORD-001" } as never);
    await expect(orderByNo("ORD-001")).resolves.toEqual({ id: 5, order_no: "ORD-001" });
    expect(mockOne).toHaveBeenCalledWith(expect.any(String), ["ORD-001"]);

    mockQuery.mockResolvedValueOnce([{ id: 1, product_name: "เสื้อ", qty: 1 }] as never);
    await expect(orderItems(5)).resolves.toEqual([{ id: 1, product_name: "เสื้อ", qty: 1 }]);
    expect(mockQuery).toHaveBeenCalledWith(expect.any(String), [5]);

    mockOne.mockResolvedValueOnce({ order_no: "ORD-001", status: "PENDING_PAYMENT" });
    await expect(activeOrderOf(10)).resolves.toEqual({ order_no: "ORD-001", status: "PENDING_PAYMENT" });
    expect(mockOne).toHaveBeenCalledWith(expect.any(String), [10]);
  });

  describe("createOrder", () => {
    function setupTxClient(clientQuery: ReturnType<typeof vi.fn>) {
      mockTx.mockImplementationOnce(async (fn) => fn({ query: clientQuery } as unknown as PoolClient));
    }

    it("throws immediately when lines is empty without starting a transaction", async () => {
      await expect(createOrder(1, [])).rejects.toThrow("ไม่มีรายการสั่งจอง");
      expect(mockTx).not.toHaveBeenCalled();
    });

    it("throws when applicant or department catalog is not found", async () => {
      const clientQuery = vi.fn().mockResolvedValueOnce({ rows: [] });
      setupTxClient(clientQuery);

      await expect(createOrder(1, [{ catalogItemId: 10, qty: 1, size: "M" }])).rejects.toThrow(
        "ไม่พบข้อมูลผู้สั่งจอง หรือยังไม่ได้กำหนดแผนกวิชา",
      );
    });

    it("throws when applicant already has an active order", async () => {
      const clientQuery = vi
        .fn()
        .mockResolvedValueOnce({
          rows: [{ id: 1, academic_year_id: 2, phone: "0812345678", catalog_id: 3, hold_minutes: 60 }],
        })
        .mockResolvedValueOnce({ rows: [{ order_no: "ORD-690001" }] });
      setupTxClient(clientQuery);

      await expect(createOrder(1, [{ catalogItemId: 10, qty: 1, size: "M" }])).rejects.toThrow(
        "มีใบสั่งจอง ORD-690001 ที่ยังไม่ได้ชำระอยู่",
      );
    });

    it("throws when a catalog item does not belong to the applicant catalog", async () => {
      const clientQuery = vi
        .fn()
        .mockResolvedValueOnce({
          rows: [{ id: 1, academic_year_id: 2, phone: "0812345678", catalog_id: 3, hold_minutes: 60 }],
        })
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce({ rows: [{ no: "ORD-690002" }] })
        .mockResolvedValueOnce({ rows: [{ id: 99, order_no: "ORD-690002" }] })
        .mockResolvedValueOnce({ rows: [] });
      setupTxClient(clientQuery);

      await expect(createOrder(1, [{ catalogItemId: 999, qty: 1, size: null }])).rejects.toThrow(
        "มีรายการที่ไม่อยู่ในใบสั่งจองของแผนกนี้",
      );
    });

    it("throws when quantity is out of range (less than 1 or greater than max_qty)", async () => {
      const makeClient = () =>
        vi
          .fn()
          .mockResolvedValueOnce({
            rows: [{ id: 1, academic_year_id: 2, phone: "0812345678", catalog_id: 3, hold_minutes: 60 }],
          })
          .mockResolvedValueOnce({ rows: [] })
          .mockResolvedValueOnce({ rows: [{ no: "ORD-690002" }] })
          .mockResolvedValueOnce({ rows: [{ id: 99, order_no: "ORD-690002" }] })
          .mockResolvedValueOnce({
            rows: [{ id: 10, unit_price: "200.00", max_qty: 2, product_id: 5, name_th: "เสื้อช็อป", size_required: false, sizes: [] }],
          });

      setupTxClient(makeClient());
      await expect(createOrder(1, [{ catalogItemId: 10, qty: 0, size: null }])).rejects.toThrow(
        'จำนวนของ "เสื้อช็อป" ไม่ถูกต้อง',
      );

      setupTxClient(makeClient());
      await expect(createOrder(1, [{ catalogItemId: 10, qty: 3, size: null }])).rejects.toThrow(
        'จำนวนของ "เสื้อช็อป" ไม่ถูกต้อง',
      );
    });

    it("throws when size is required but missing", async () => {
      const clientQuery = vi
        .fn()
        .mockResolvedValueOnce({
          rows: [{ id: 1, academic_year_id: 2, phone: "0812345678", catalog_id: 3, hold_minutes: 60 }],
        })
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce({ rows: [{ no: "ORD-690002" }] })
        .mockResolvedValueOnce({ rows: [{ id: 99, order_no: "ORD-690002" }] })
        .mockResolvedValueOnce({
          rows: [{ id: 10, unit_price: "200.00", max_qty: 2, product_id: 5, name_th: "เสื้อช็อป", size_required: true, sizes: ["M", "L"] }],
        });
      setupTxClient(clientQuery);

      await expect(createOrder(1, [{ catalogItemId: 10, qty: 1, size: null }])).rejects.toThrow(
        'กรุณาเลือกไซซ์ของ "เสื้อช็อป"',
      );
    });

    it("throws when selected size is not in allowed sizes", async () => {
      const clientQuery = vi
        .fn()
        .mockResolvedValueOnce({
          rows: [{ id: 1, academic_year_id: 2, phone: "0812345678", catalog_id: 3, hold_minutes: 60 }],
        })
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce({ rows: [{ no: "ORD-690002" }] })
        .mockResolvedValueOnce({ rows: [{ id: 99, order_no: "ORD-690002" }] })
        .mockResolvedValueOnce({
          rows: [{ id: 10, unit_price: "200.00", max_qty: 2, product_id: 5, name_th: "เสื้อช็อป", size_required: true, sizes: ["M", "L"] }],
        });
      setupTxClient(clientQuery);

      await expect(createOrder(1, [{ catalogItemId: 10, qty: 1, size: "XXXL" }])).rejects.toThrow(
        'ไซซ์ของ "เสื้อช็อป" ไม่ถูกต้อง',
      );
    });

    it("creates order and inserts all order items on happy path", async () => {
      const clientQuery = vi
        .fn()
        .mockResolvedValueOnce({
          rows: [{ id: 1, academic_year_id: 2, phone: "0812345678", catalog_id: 3, hold_minutes: 60 }],
        })
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce({ rows: [{ no: "ORD-690005" }] })
        .mockResolvedValueOnce({ rows: [{ id: 99, order_no: "ORD-690005" }] })
        .mockResolvedValueOnce({
          rows: [{ id: 10, unit_price: "250.00", max_qty: 2, product_id: 5, name_th: "เสื้อช็อป", size_required: true, sizes: ["M", "L"] }],
        })
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValue({ rows: [] }); // รายการบังคับซื้อ: ไม่มี
      setupTxClient(clientQuery);

      const orderNo = await createOrder(1, [{ catalogItemId: 10, qty: 2, size: "L" }]);

      expect(orderNo).toBe("ORD-690005");
      // ตรวจรายการบังคับซื้อเกิดขึ้นหลังบันทึกรายการ จึงไม่ใช่คิวรีสุดท้าย
      expect(clientQuery).toHaveBeenCalledWith(
        expect.stringContaining("INSERT INTO order_item"),
        [99, 10, 5, "เสื้อช็อป", "L", 2, "250.00"],
      );
    });
  });

  describe("issueReceipt", () => {
    it("returns existing receipt_no idempotently when already issued", async () => {
      const clientQuery = vi.fn().mockResolvedValueOnce({ rows: [{ receipt_no: "RC-690001" }] });
      const client = { query: clientQuery } as unknown as PoolClient;

      await expect(issueReceipt(client, 99, 12, 7)).resolves.toBe("RC-690001");
      expect(clientQuery).toHaveBeenCalledTimes(1);
    });

    it("generates a new receipt_no and inserts receipt when none exists", async () => {
      const clientQuery = vi
        .fn()
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce({ rows: [{ academic_year_id: 2, total_amount: "500.00" }] })
        .mockResolvedValueOnce({ rows: [{ no: "RC-690002" }] })
        .mockResolvedValueOnce({ rows: [] });
      const client = { query: clientQuery } as unknown as PoolClient;

      await expect(issueReceipt(client, 99, 12, 7)).resolves.toBe("RC-690002");
      expect(clientQuery).toHaveBeenLastCalledWith(
        expect.stringContaining("INSERT INTO receipt"),
        [99, 12, "RC-690002", "500.00", 7],
      );
    });
  });
});
