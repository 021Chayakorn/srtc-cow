import { describe, it, expect, vi, beforeAll, beforeEach, afterAll } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const cookieMap = new Map<string, string>();
const mockCookieStore = {
  get: (name: string) => {
    const value = cookieMap.get(name);
    return value ? { name, value } : undefined;
  },
  set: (name: string, value: string) => {
    cookieMap.set(name, value);
  },
  delete: (name: string) => {
    cookieMap.delete(name);
  },
};

class RedirectSignal extends Error {
  constructor(public readonly url: string) {
    super(`NEXT_REDIRECT:${url}`);
  }
}

const mockRevalidatePath = vi.fn();

vi.mock("next/headers", () => ({
  cookies: async () => mockCookieStore,
  headers: async () => ({
    get: (name: string) => {
      if (name === "x-forwarded-for") return "198.51.100.42";
      if (name === "user-agent") return "RealDBIntegrationTest/1.0";
      return null;
    },
  }),
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string): never => {
    throw new RedirectSignal(url);
  },
  // โค้ดจริงเรียก unstable_rethrow เพื่อส่งต่อสัญญาณ redirect ออกไป
  unstable_rethrow: (e: unknown) => {
    if (e instanceof RedirectSignal) throw e;
  },
}));

vi.mock("next/cache", () => ({
  revalidatePath: (p: string) => mockRevalidatePath(p),
}));

import { one, pool } from "@/lib/db";
import { catalogForApplicant, orderByNo, orderItems } from "@/lib/orders";
import { resetTestData, getSeededApplicants } from "./db-helper";

describe("Real-DB Integration: Applicant Order & Slip Flow", () => {
  let tmpUploadDir: string;
  let actions: typeof import("@/app/actions");
  let filesLib: typeof import("@/lib/files");

  beforeAll(async () => {
    tmpUploadDir = await mkdtemp(path.join(os.tmpdir(), "srtc-realdb-app-"));
    process.env.UPLOAD_DIR = tmpUploadDir;
    actions = await import("@/app/actions");
    filesLib = await import("@/lib/files");
  });

  beforeEach(async () => {
    vi.clearAllMocks();
    cookieMap.clear();
    await resetTestData();
  });

  it("rejects order submission while system ordering is disabled", async () => {
    const [app] = await getSeededApplicants(1);
    const loginForm = new FormData();
    loginForm.set("code", app.applicant_code);
    loginForm.set("phone", "0891112222");
    await expect(actions.loginAction(null, loginForm)).rejects.toThrow("NEXT_REDIRECT:/shop");

    const previousSetting = await one<{ value: { enabled?: boolean } }>(
      `SELECT value FROM app_setting WHERE key = 'ordering'`,
    );
    try {
      await pool.query(
        `INSERT INTO app_setting (key,value,updated_at) VALUES ('ordering','{"enabled":false}'::jsonb,now())
         ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value, updated_at=now()`,
      );

      const form = new FormData();
      form.set("cart", JSON.stringify([{ catalogItemId: 1, qty: 1, size: null }]));
      await expect(actions.placeOrderAction(null, form)).resolves.toEqual({
        error: "ขณะนี้ปิดรับสั่งจองแล้ว",
      });

      const count = await one<{ count: string }>(
        `SELECT count(*)::text AS count FROM "order" WHERE applicant_id = $1`,
        [app.id],
      );
      expect(count?.count).toBe("0");
    } finally {
      if (previousSetting) {
        await pool.query(
          `UPDATE app_setting SET value=$1::jsonb, updated_at=now() WHERE key='ordering'`,
          [JSON.stringify(previousSetting.value)],
        );
      } else {
        await pool.query(`DELETE FROM app_setting WHERE key='ordering'`);
      }
    }
  });

  afterAll(async () => {
    delete process.env.UPLOAD_DIR;
    await rm(tmpUploadDir, { recursive: true, force: true });
    await pool.end();
  });

  it("runs full real-DB flow: login -> place order (DB trigger totals) -> choose payment -> upload slip -> duplicate slip detection", async () => {
    const [app1, app2] = await getSeededApplicants(2);
    expect(app1).toBeDefined();
    expect(app2).toBeDefined();

    // 1) Applicant 1 logs in against real PostgreSQL
    const loginForm = new FormData();
    loginForm.set("code", app1.applicant_code);
    loginForm.set("phone", "0891112222");

    await expect(actions.loginAction(null, loginForm)).rejects.toThrow("NEXT_REDIRECT:/shop");
    expect(cookieMap.get("srtc_app")).toMatch(/^[0-9a-f]{64}$/);

    // Verify phone persisted in real DB
    const dbApp1 = await one<{ phone: string }>("SELECT phone FROM applicant WHERE id = $1", [app1.id]);
    expect(dbApp1?.phone).toBe("0891112222");

    // 2) Fetch real department catalog & pick 2 real items
    const cat = await catalogForApplicant(app1.id);
    expect(cat).not.toBeNull();
    expect(cat!.items.length).toBeGreaterThan(0);

    const itemWithSize = cat!.items.find((i) => i.size_required && i.sizes.length > 0)!;
    const itemNoSize = cat!.items.find((i) => !i.size_required)!;
    expect(itemWithSize).toBeDefined();
    expect(itemNoSize).toBeDefined();

    const chosenIds = new Set([itemWithSize.catalog_item_id, itemNoSize.catalog_item_id]);
    const cart = [
      { catalogItemId: itemWithSize.catalog_item_id, qty: 2, size: itemWithSize.sizes[0] },
      { catalogItemId: itemNoSize.catalog_item_id, qty: 1, size: null },
      // รายการบังคับซื้อที่เหลือต้องอยู่ในใบแรกด้วย
      ...cat!.items
        .filter((i) => i.is_required && !chosenIds.has(i.catalog_item_id))
        .map((i) => ({
          catalogItemId: i.catalog_item_id,
          qty: 1,
          size: i.size_required ? i.sizes[0] : null,
        })),
    ];
    const expectedTotal = cart.reduce((sum, line) => {
      const it = cat!.items.find((i) => i.catalog_item_id === line.catalogItemId)!;
      return sum + Number(it.unit_price) * line.qty;
    }, 0);

    // 3) Place order via real Server Action + real PostgreSQL transaction + DB triggers
    const orderForm = new FormData();
    orderForm.set("cart", JSON.stringify(cart));

    let orderNo = "";
    try {
      await actions.placeOrderAction(null, orderForm);
    } catch (e) {
      expect(e).toBeInstanceOf(RedirectSignal);
      orderNo = (e as RedirectSignal).url.replace("/o/", "");
    }
    expect(orderNo).toMatch(/^\d{2}-\d{6}$/);

    const created = await orderByNo(orderNo);
    expect(created).not.toBeNull();
    expect(created!.status).toBe("PENDING_PAYMENT");
    // Verified PostgreSQL trigger computed total_amount from order_item.line_total!
    expect(Number(created!.total_amount)).toBe(expectedTotal);

    const items = await orderItems(created!.id);
    expect(items).toHaveLength(cart.length);

    // 4) Prevent duplicate active order for same applicant
    const dupRes = await actions.placeOrderAction(null, orderForm);
    expect(dupRes).toEqual({ error: expect.stringContaining("ที่ยังไม่ได้ชำระอยู่") });

    // 5) Choose payment method = CASH -> updates real DB
    const payChoiceForm = new FormData();
    payChoiceForm.set("orderNo", orderNo);
    payChoiceForm.set("method", "CASH");
    await actions.choosePaymentAction(payChoiceForm);
    expect((await orderByNo(orderNo))?.payment_choice).toBe("CASH");

    // 6) Upload slip -> saves real PNG on disk + upload_file + payment + order SLIP_REVIEW
    const slipBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);
    const slipForm = new FormData();
    slipForm.set("orderNo", orderNo);
    slipForm.set("ref", "KPLUS-12345");
    slipForm.set("slip", new File([slipBytes], "slip1.png", { type: "image/png" }));

    await expect(actions.uploadSlipAction(null, slipForm)).resolves.toEqual({ ok: true });

    const afterSlip = await orderByNo(orderNo);
    expect(afterSlip?.status).toBe("SLIP_REVIEW");
    expect(afterSlip?.payment_status).toBe("PENDING");
    expect(afterSlip?.slip_file_id).toBeTruthy();

    // 7) Applicant 2 logs in, places an order, and uploads the EXACT SAME slip image -> duplicateSlip detects app1's orderNo!
    cookieMap.clear();
    const login2 = new FormData();
    login2.set("code", app2.applicant_code);
    login2.set("phone", "0890000001");
    await expect(actions.loginAction(null, login2)).rejects.toThrow("NEXT_REDIRECT:/shop");

    const cat2 = await catalogForApplicant(app2.id);
    const firstItem2 = cat2!.items[0];
    const order2Form = new FormData();
    order2Form.set(
      "cart",
      JSON.stringify(
        cat2!.items
          .filter((i) => i.is_required || i.catalog_item_id === firstItem2.catalog_item_id)
          .map((i) => ({
            catalogItemId: i.catalog_item_id,
            qty: 1,
            size: i.size_required ? i.sizes[0] : null,
          })),
      ),
    );

    let orderNo2 = "";
    try {
      await actions.placeOrderAction(null, order2Form);
    } catch (e) {
      orderNo2 = (e as RedirectSignal).url.replace("/o/", "");
    }

    const slipForm2 = new FormData();
    slipForm2.set("orderNo", orderNo2);
    slipForm2.set("slip", new File([slipBytes], "same-slip.png", { type: "image/png" }));
    await expect(actions.uploadSlipAction(null, slipForm2)).resolves.toEqual({ ok: true });

    const order2 = await orderByNo(orderNo2);
    const dupes = await filesLib.duplicateSlip(order2!.slip_file_id!, order2!.id);
    expect(dupes).toEqual([{ order_no: orderNo }]);
  });

  it("blocks cross-applicant slip upload and allows self-cancel on PENDING_PAYMENT", async () => {
    const [app1, app2] = await getSeededApplicants(2);

    // App 1 creates order
    const login1 = new FormData();
    login1.set("code", app1.applicant_code);
    login1.set("phone", "0890000002");
    await expect(actions.loginAction(null, login1)).rejects.toThrow("NEXT_REDIRECT:/shop");

    const cat1 = await catalogForApplicant(app1.id);
    const item = cat1!.items[0];
    const orderForm = new FormData();
    orderForm.set(
      "cart",
      JSON.stringify(
        cat1!.items
          .filter((i) => i.is_required || i.catalog_item_id === item.catalog_item_id)
          .map((i) => ({
            catalogItemId: i.catalog_item_id,
            qty: 1,
            size: i.size_required ? i.sizes[0] : null,
          })),
      ),
    );

    let orderNo = "";
    try {
      await actions.placeOrderAction(null, orderForm);
    } catch (e) {
      orderNo = (e as RedirectSignal).url.replace("/o/", "");
    }

    // Switch session to App 2 and try uploading slip to App 1's order -> rejected
    cookieMap.clear();
    const login2 = new FormData();
    login2.set("code", app2.applicant_code);
    login2.set("phone", "0890000001");
    await expect(actions.loginAction(null, login2)).rejects.toThrow("NEXT_REDIRECT:/shop");

    const stealSlip = new FormData();
    stealSlip.set("orderNo", orderNo);
    stealSlip.set("slip", new File([new Uint8Array([1, 2, 3])], "fake.png", { type: "image/png" }));
    await expect(actions.uploadSlipAction(null, stealSlip)).resolves.toEqual({
      error: "ไม่มีสิทธิ์ทำรายการนี้",
    });

    // Switch back to App 1 and cancel order
    cookieMap.clear();
    await expect(actions.loginAction(null, login1)).rejects.toThrow("NEXT_REDIRECT:/shop");

    const cancelForm = new FormData();
    cancelForm.set("orderNo", orderNo);
    await expect(actions.cancelOrderAction(cancelForm)).rejects.toThrow("NEXT_REDIRECT:/shop");

    const cancelled = await orderByNo(orderNo);
    expect(cancelled?.status).toBe("CANCELLED");

    const auditRow = await one<{ action: string }>(
      `SELECT action FROM audit_log WHERE entity = 'order' AND entity_id = $1 AND action = 'ORDER_CANCEL_SELF'`,
      [orderNo],
    );
    expect(auditRow?.action).toBe("ORDER_CANCEL_SELF");
  });
});
