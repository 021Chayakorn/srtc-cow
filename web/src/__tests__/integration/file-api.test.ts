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

vi.mock("next/headers", () => ({
  cookies: async () => mockCookieStore,
  headers: async () => ({ get: () => null }),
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
  revalidatePath: vi.fn(),
}));

import { pool } from "@/lib/db";
import { catalogForApplicant, createOrder, orderByNo } from "@/lib/orders";
import { resetTestData, getSeededApplicants } from "./db-helper";

describe("Real-DB Integration: GET /api/file/[id] (Postgres + Disk I/O + Auth)", () => {
  let tmpUploadDir: string;
  let applicantActions: typeof import("@/app/actions");
  let staffActions: typeof import("@/app/staff/actions");
  let fileRoute: typeof import("@/app/api/file/[id]/route");

  beforeAll(async () => {
    tmpUploadDir = await mkdtemp(path.join(os.tmpdir(), "srtc-realdb-file-"));
    process.env.UPLOAD_DIR = tmpUploadDir;
    applicantActions = await import("@/app/actions");
    staffActions = await import("@/app/staff/actions");
    fileRoute = await import("@/app/api/file/[id]/route");
  });

  beforeEach(async () => {
    cookieMap.clear();
    await resetTestData();
  });

  afterAll(async () => {
    delete process.env.UPLOAD_DIR;
    await rm(tmpUploadDir, { recursive: true, force: true });
    await pool.end();
  });

  it("enforces 401, 403, 200 (owner & staff with real bytes), and 404 against real PostgreSQL", async () => {
    const [app1, app2] = await getSeededApplicants(2);

    // 1) App 1 logs in, creates order, and uploads a real PNG slip
    const login1 = new FormData();
    login1.set("code", app1.applicant_code);
    login1.set("phone", "0890000001");
    await expect(applicantActions.loginAction(null, login1)).rejects.toThrow("NEXT_REDIRECT:/shop");

    const cat = await catalogForApplicant(app1.id);
    const item = cat!.items[0];
    // รายการบังคับซื้อต้องอยู่ในใบสั่งจองใบแรกเสมอ
    const orderNo = await createOrder(
      app1.id,
      cat!.items
        .filter((i) => i.is_required || i.catalog_item_id === item.catalog_item_id)
        .map((i) => ({
          catalogItemId: i.catalog_item_id,
          qty: 1,
          size: i.size_required ? i.sizes[0] : null,
        })),
    );

    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 42, 99]);
    const slipForm = new FormData();
    slipForm.set("orderNo", orderNo);
    slipForm.set("slip", new File([pngBytes], "real-slip.png", { type: "image/png" }));
    await expect(applicantActions.uploadSlipAction(null, slipForm)).resolves.toEqual({ ok: true });

    const order = (await orderByNo(orderNo))!;
    const fileId = order.slip_file_id!;
    expect(fileId).toBeTruthy();

    // 2) Owning applicant can download their own slip (200 + exact disk bytes)
    const ownerRes = await fileRoute.GET(new Request(`http://localhost/api/file/${fileId}`), {
      params: Promise.resolve({ id: fileId }),
    } as never);
    expect(ownerRes.status).toBe(200);
    expect(ownerRes.headers.get("content-type")).toBe("image/png");
    expect(new Uint8Array(await ownerRes.arrayBuffer())).toEqual(pngBytes);

    // 3) Unauthenticated request -> 401
    cookieMap.clear();
    const unauthRes = await fileRoute.GET(new Request(`http://localhost/api/file/${fileId}`), {
      params: Promise.resolve({ id: fileId }),
    } as never);
    expect(unauthRes.status).toBe(401);

    // 4) Another applicant -> 403 forbidden
    const login2 = new FormData();
    login2.set("code", app2.applicant_code);
    login2.set("phone", "0890000002");
    await expect(applicantActions.loginAction(null, login2)).rejects.toThrow("NEXT_REDIRECT:/shop");

    const otherRes = await fileRoute.GET(new Request(`http://localhost/api/file/${fileId}`), {
      params: Promise.resolve({ id: fileId }),
    } as never);
    expect(otherRes.status).toBe(403);

    // 5) Staff (finance) can download any applicant's slip -> 200
    cookieMap.clear();
    const staffForm = new FormData();
    staffForm.set("username", "finance");
    staffForm.set("password", "changeme");
    await expect(staffActions.staffLoginAction(null, staffForm)).rejects.toThrow("NEXT_REDIRECT:/staff");

    const staffRes = await fileRoute.GET(new Request(`http://localhost/api/file/${fileId}`), {
      params: Promise.resolve({ id: fileId }),
    } as never);
    expect(staffRes.status).toBe(200);
    expect(new Uint8Array(await staffRes.arrayBuffer())).toEqual(pngBytes);

    // 6) Non-existent UUID -> 404
    const missingRes = await fileRoute.GET(
      new Request("http://localhost/api/file/00000000-0000-0000-0000-000000000000"),
      { params: Promise.resolve({ id: "00000000-0000-0000-0000-000000000000" }) } as never,
    );
    expect(missingRes.status).toBe(404);
  });
});
