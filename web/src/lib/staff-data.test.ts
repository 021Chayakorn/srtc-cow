import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("./db", () => ({
  query: vi.fn(),
  one: vi.fn(),
}));

import { query, one } from "./db";
import { slipQueue, orderTable, applicantTable, applicantPage, departments, dashboard } from "./staff-data";

const mockQuery = vi.mocked(query);
const mockOne = vi.mocked(one);

describe("staff-data", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("slipQueue returns one page of pending transfer payments with totals", async () => {
    const rows = [{ payment_id: 1, order_no: "ORD-001", amount: "350.00", duplicates: [] }];
    mockQuery.mockResolvedValueOnce([{ n: 45 }] as never).mockResolvedValueOnce(rows as never);

    await expect(slipQueue({ page: 2 })).resolves.toEqual({ rows, total: 45, page: 2, pages: 3, pageSize: 20 });
    expect(mockQuery).toHaveBeenNthCalledWith(1, expect.stringContaining("p.status = 'PENDING'"), [null]);
    expect(mockQuery).toHaveBeenNthCalledWith(2, expect.stringContaining("LIMIT $2 OFFSET $3"), [null, 20, 20]);
  });

  it("slipQueue clamps page to range and passes search term", async () => {
    mockQuery.mockResolvedValueOnce([{ n: 0 }] as never).mockResolvedValueOnce([] as never);

    await expect(slipQueue({ q: "สมชาย", page: 9 })).resolves.toMatchObject({ total: 0, page: 1, pages: 1 });
    expect(mockQuery).toHaveBeenNthCalledWith(2, expect.any(String), ["สมชาย", 20, 0]);
  });

  it("orderTable applies default and custom filter parameters", async () => {
    mockQuery.mockResolvedValue([]);

    await orderTable({});
    expect(mockQuery).toHaveBeenLastCalledWith(expect.any(String), [null, null, null, 500]);

    await orderTable({ departmentId: 3, status: "PAID", q: "สมชาย", limit: 25 });
    expect(mockQuery).toHaveBeenLastCalledWith(expect.any(String), [3, "PAID", "สมชาย", 25]);
  });

  it("applicantTable applies default and custom filter parameters", async () => {
    mockQuery.mockResolvedValue([]);

    await applicantTable({});
    expect(mockQuery).toHaveBeenLastCalledWith(expect.any(String), [null, null, 1000]);

    await applicantTable({ departmentId: 2, q: "6900", limit: 50 });
    expect(mockQuery).toHaveBeenLastCalledWith(expect.any(String), [2, "6900", 50]);
  });

  it("departments returns ordered department list", async () => {
    const depts = [{ id: 1, code: "20101", name_th: "ช่างยนต์", level_name: "ปวช." }];
    mockQuery.mockResolvedValueOnce(depts);

    await expect(departments()).resolves.toEqual(depts);
  });

  it("dashboard aggregates all summary and breakdown queries", async () => {
    const sum = {
      orders: 10,
      paid_orders: 6,
      pending: 2,
      slip_review: 1,
      cancelled: 1,
      picked_up: 3,
      revenue: "6000.00",
      pending_amount: "2000.00",
      applicants: 20,
      ordered_applicants: 9,
    };
    const todo = { slips: 1, cash_waiting: 1, expiring: 0, ready_pickup: 3, cash_open: 1 };
    const byMethod = [{ method: "TRANSFER", cnt: 4, amount: "4000.00" }];
    const byDept = [{ dept_code: "20101", dept_name: "ช่างยนต์", applicants: 10, orders: 5, paid: 3, revenue: "3000.00" }];
    const topProducts = [{ product_name: "เสื้อช็อป", qty: 6, amount: "2100.00" }];
    const sizeReport = [{ dept_name: "ช่างยนต์", product_name: "เสื้อช็อป", size_label: "L", qty_total: 4, qty_paid: 3 }];
    const daily = [{ d: "2026-12-08", cnt: 2, amount: "2000.00" }];

    mockOne.mockResolvedValueOnce(sum).mockResolvedValueOnce(todo);
    mockQuery
      .mockResolvedValueOnce(byMethod)
      .mockResolvedValueOnce(byDept)
      .mockResolvedValueOnce(topProducts)
      .mockResolvedValueOnce(sizeReport)
      .mockResolvedValueOnce(daily);

    const res = await dashboard();

    expect(res).toEqual({ sum, todo, byMethod, byDept, topProducts, sizeReport, daily });
    expect(mockOne).toHaveBeenCalledTimes(2);
    expect(mockQuery).toHaveBeenCalledTimes(5);
  });

  it("applicantPage counts every status from the database and pages the filtered rows", async () => {
    mockQuery
      .mockResolvedValueOnce([
        { status: null, n: 1400, paid: 0, revenue: null },
        { status: "PAID", n: 90, paid: 90, revenue: "18900.00" },
        { status: "SLIP_REVIEW", n: 9, paid: 0, revenue: null },
      ] as never)
      .mockResolvedValueOnce([] as never);

    const r = await applicantPage({ status: "NONE", page: 3 });
    expect(r.counts).toMatchObject({ "": 1499, NONE: 1400, PAID: 90, SLIP_REVIEW: 9 });
    expect(r).toMatchObject({ total: 1400, page: 3, pages: 28, paid: 90, revenue: 18900 });
    expect(mockQuery).toHaveBeenNthCalledWith(2, expect.stringContaining("LIMIT $4 OFFSET $5"), [null, null, "NONE", 50, 100]);
  });
});
