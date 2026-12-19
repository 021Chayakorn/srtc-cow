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
      if (name === "x-forwarded-for") return "198.51.100.77";
      if (name === "user-agent") return "RealDBStaffTest/1.0";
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
import { catalogForApplicant, createOrder, orderByNo } from "@/lib/orders";
import { slipQueue, orderTable, dashboard } from "@/lib/staff-data";
import { resetTestData, getSeededApplicants } from "./db-helper";

describe("Real-DB Integration: Staff Payment, Cash Session, Pickup & Dashboard", () => {
  let tmpUploadDir: string;
  let applicantActions: typeof import("@/app/actions");
  let staffActions: typeof import("@/app/staff/actions");

  beforeAll(async () => {
    tmpUploadDir = await mkdtemp(path.join(os.tmpdir(), "srtc-realdb-staff-"));
    process.env.UPLOAD_DIR = tmpUploadDir;
    applicantActions = await import("@/app/actions");
    staffActions = await import("@/app/staff/actions");
  });

  beforeEach(async () => {
    vi.clearAllMocks();
    cookieMap.clear();
    await resetTestData();
  });

  afterAll(async () => {
    delete process.env.UPLOAD_DIR;
    await rm(tmpUploadDir, { recursive: true, force: true });
    await pool.end();
  });

  async function loginAsStaff(username: "admin" | "finance" | "teacher" | "issuer") {
    cookieMap.delete("srtc_staff");
    const form = new FormData();
    form.set("username", username);
    form.set("password", "changeme");
    await expect(staffActions.staffLoginAction(null, form)).rejects.toThrow("NEXT_REDIRECT:/staff");
  }

  async function createSeededOrder(applicantIndex: number) {
    const apps = await getSeededApplicants(applicantIndex + 1);
    const app = apps[applicantIndex];
    const cat = await catalogForApplicant(app.id);
    const item = cat!.items[0];
    // รายการบังคับซื้อต้องอยู่ในใบสั่งจองใบแรกเสมอ
    const orderNo = await createOrder(
      app.id,
      cat!.items
        .filter((i) => i.is_required || i.catalog_item_id === item.catalog_item_id)
        .map((i) => ({
          catalogItemId: i.catalog_item_id,
          qty: 1,
          size: i.size_required ? i.sizes[0] : null,
        })),
    );
    const order = (await orderByNo(orderNo))!;
    return { app, order };
  }

  it("rejects invalid staff password using real pgcrypto crypt() check", async () => {
    const form = new FormData();
    form.set("username", "finance");
    form.set("password", "wrong-password");

    await expect(staffActions.staffLoginAction(null, form)).resolves.toEqual({
      error: "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง",
    });

    const attempt = await one<{ success: boolean }>(
      "SELECT success FROM login_attempt WHERE username = 'finance' ORDER BY id DESC LIMIT 1",
    );
    expect(attempt?.success).toBe(false);
  });

  it("handles full transfer slip lifecycle: upload -> slipQueue -> reject -> re-upload -> approve -> receipt -> pickup -> dashboard", async () => {
    const { app, order } = await createSeededOrder(0);

    // Applicant logs in and uploads slip
    const appLogin = new FormData();
    appLogin.set("code", app.applicant_code);
    appLogin.set("phone", "0890000001");
    await expect(applicantActions.loginAction(null, appLogin)).rejects.toThrow("NEXT_REDIRECT:/shop");

    const uploadForm = new FormData();
    uploadForm.set("orderNo", order.order_no);
    uploadForm.set("ref", "REF-FIRST");
    uploadForm.set("slip", new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1])], "s1.png", { type: "image/png" }));
    await expect(applicantActions.uploadSlipAction(null, uploadForm)).resolves.toEqual({ ok: true });

    // Verify slip appears in real slipQueue()
    const queue1 = (await slipQueue()).rows;
    expect(queue1).toHaveLength(1);
    expect(queue1[0].order_no).toBe(order.order_no);

    // Teacher logs in and rejects slip
    await loginAsStaff("teacher");
    const rejectForm = new FormData();
    rejectForm.set("paymentId", String(queue1[0].payment_id));
    rejectForm.set("reason", "สลิปไม่ชัด");
    await staffActions.rejectSlipAction(rejectForm);

    expect((await orderByNo(order.order_no))?.status).toBe("PENDING_PAYMENT");
    expect((await slipQueue()).rows).toHaveLength(0);

    // Applicant re-uploads clearer slip
    const uploadForm2 = new FormData();
    uploadForm2.set("orderNo", order.order_no);
    uploadForm2.set("ref", "REF-SECOND");
    uploadForm2.set("slip", new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 2])], "s2.png", { type: "image/png" }));
    await expect(applicantActions.uploadSlipAction(null, uploadForm2)).resolves.toEqual({ ok: true });

    const queue2 = (await slipQueue()).rows;
    expect(queue2).toHaveLength(1);

    // Finance approves slip -> PAID + real receipt generated by next_doc_no()
    await loginAsStaff("finance");
    const approveForm = new FormData();
    approveForm.set("paymentId", String(queue2[0].payment_id));
    // อนุมัติสลิปแล้วระบบพาไปหน้าใบเสร็จ
    await expect(staffActions.approveSlipAction(approveForm)).rejects.toThrow("NEXT_REDIRECT:/?receipt=");

    const paidOrder = await orderByNo(order.order_no);
    expect(paidOrder?.status).toBe("PAID");
    expect(paidOrder?.receipt_no).toMatch(/^R\d{2}-\d{6}$/);

    // Issuer marks order as PICKED_UP
    await loginAsStaff("issuer");
    const pickupForm = new FormData();
    pickupForm.set("orderId", String(order.id));
    await staffActions.markPickedUpAction(pickupForm);

    const pickedUpOrder = await orderByNo(order.order_no);
    expect(pickedUpOrder?.status).toBe("PICKED_UP");
    expect(pickedUpOrder?.picked_up_at).not.toBeNull();

    // Real dashboard() and orderTable() reflect the completed order
    const rows = await orderTable({ status: "PICKED_UP" });
    expect(rows).toHaveLength(1);
    expect(rows[0].is_paid).toBe(true);

    const dash = await dashboard();
    expect(dash.sum.paid_orders).toBe(1);
    expect(dash.sum.picked_up).toBe(1);
    expect(Number(dash.sum.revenue)).toBe(Number(order.total_amount));
  });

  it("enforces FINANCE role on confirmCashAction, tracks cash_session expected_total and diff_amount on close", async () => {
    const { order } = await createSeededOrder(0);

    // Teacher cannot confirm cash
    await loginAsStaff("teacher");
    const cashForm = new FormData();
    cashForm.set("orderId", String(order.id));
    // สิทธิ์ไม่พอ: พากลับพร้อมข้อความไทย แทนการโยน FORBIDDEN ดิบ
    await expect(staffActions.confirmCashAction(cashForm)).rejects.toThrow("NEXT_REDIRECT:/?flash=");

    // Finance confirms cash -> opens cash_session, marks PAID, issues receipt
    await loginAsStaff("finance");
    // รับเงินมาเกินยอด ระบบต้องบันทึกเงินทอนและพาไปหน้าใบเสร็จ
    const received = Number(order.total_amount) + 60;
    cashForm.set("received", String(received));
    await expect(staffActions.confirmCashAction(cashForm)).rejects.toThrow("NEXT_REDIRECT:/?receipt=");

    const cashPay = await one<{ cash_received: string; cash_change: string }>(
      `SELECT cash_received, cash_change FROM payment WHERE order_id = $1 AND method = 'CASH'`,
      [order.id],
    );
    expect(Number(cashPay?.cash_received)).toBe(received);
    expect(Number(cashPay?.cash_change)).toBe(60);

    const paidOrder = await orderByNo(order.order_no);
    expect(paidOrder?.status).toBe("PAID");
    expect(paidOrder?.payment_choice).toBe("CASH");
    expect(paidOrder?.receipt_no).toMatch(/^R\d{2}-\d{6}$/);

    const session = await one<{ id: number; status: string; expected_total: string }>(
      "SELECT id::int, status::text, expected_total FROM cash_session WHERE status = 'OPEN' LIMIT 1",
    );
    expect(session).not.toBeNull();
    expect(Number(session!.expected_total)).toBe(Number(order.total_amount));

    // Close cash session with exact counted amount -> PostgreSQL generated diff_amount = 0
    const closeForm = new FormData();
    closeForm.set("sessionId", String(session!.id));
    closeForm.set("counted", String(Number(order.total_amount)));
    closeForm.set("note", "ปิดยอดตรง");
    await staffActions.closeCashSessionAction(closeForm);

    const closed = await one<{ status: string; diff_amount: string }>(
      "SELECT status::text, diff_amount FROM cash_session WHERE id = $1",
      [session!.id],
    );
    expect(closed?.status).toBe("CLOSED");
    expect(Number(closed?.diff_amount)).toBe(0);
  });
});
