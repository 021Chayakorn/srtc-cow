import { describe, it, expect, vi, beforeEach, afterAll } from "vitest";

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
  headers: async () => ({ get: () => "198.51.100.99" }),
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
import { loginAction } from "@/app/actions";
import { staffLoginAction } from "@/app/staff/actions";
import { goAction } from "@/app/admin/actions";
import { POST as restorePost } from "@/app/api/admin/restore/route";
import { resetTestData, getSeededApplicants } from "./db-helper";

describe("Real-DB Security Integration: Lockout, Phone Binding, Restore Hardening & Open Redirect", () => {
  beforeEach(async () => {
    cookieMap.clear();
    await resetTestData();
  });

  afterAll(async () => {
    await pool.end();
  });

  it("locks out staff login after 5 failed attempts (real PostgreSQL login_attempt + app_setting)", async () => {
    for (let i = 0; i < 5; i++) {
      const form = new FormData();
      form.set("username", "finance");
      form.set("password", `wrong-${i}`);
      const res = await staffLoginAction(null, form);
      expect(res).toEqual({ error: "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง" });
    }

    // 6th attempt even with CORRECT password must be locked out!
    const validForm = new FormData();
    validForm.set("username", "finance");
    validForm.set("password", "changeme");
    const locked = await staffLoginAction(null, validForm);
    expect(locked.error).toContain("ลองเข้าสู่ระบบผิดเกินกำหนด");
  });

  it("binds applicant phone on first login and blocks impersonation with wrong phone", async () => {
    const [app1] = await getSeededApplicants(1);

    // First login binds phone 089-111-2222
    const first = new FormData();
    first.set("code", app1.applicant_code);
    first.set("phone", "089-111-2222");
    await expect(loginAction(null, first)).rejects.toThrow("NEXT_REDIRECT:/shop");

    // Impersonator tries same code without phone or with different phone -> blocked
    cookieMap.clear();
    const wrongPhone = new FormData();
    wrongPhone.set("code", app1.applicant_code);
    wrongPhone.set("phone", "080-000-0000");
    await expect(loginAction(null, wrongPhone)).resolves.toEqual({
      error: "เบอร์โทรไม่ตรงกับที่ลงทะเบียนไว้ กรุณาติดต่องานสหการ",
    });

    // Real applicant logs in again with matching phone (different formatting) -> allowed
    const matchingPhone = new FormData();
    matchingPhone.set("code", app1.applicant_code);
    matchingPhone.set("phone", "0891112222");
    await expect(loginAction(null, matchingPhone)).rejects.toThrow("NEXT_REDIRECT:/shop");
  });

  it("hardens POST /api/admin/restore against CSRF Origin mismatch and psql meta-commands", async () => {
    // Log in as ADMIN
    const login = new FormData();
    login.set("username", "admin");
    login.set("password", "changeme");
    await expect(staffLoginAction(null, login)).rejects.toThrow("NEXT_REDIRECT:/staff");

    // 1) Cross-origin CSRF attempt -> 403
    const csrfReq = new Request("http://localhost:4000/api/admin/restore", {
      method: "POST",
      headers: { origin: "https://evil.example", host: "localhost:4000" },
    });
    const csrfRes = await restorePost(csrfReq);
    expect(csrfRes.status).toBe(403);

    // 2) SQL dump containing psql shell meta-command (\!) -> 400
    const badForm = new FormData();
    badForm.set("confirm", "RESTORE");
    badForm.set(
      "dump",
      new File(["INSERT INTO x VALUES (1);\n\\! id\n"], "evil.sql", { type: "text/plain" }),
    );
    const metaReq = new Request("http://localhost:4000/api/admin/restore", {
      method: "POST",
      headers: { origin: "http://localhost:4000", host: "localhost:4000" },
      body: badForm,
    });
    const metaRes = await restorePost(metaReq);
    expect(metaRes.status).toBe(400);
    expect(await metaRes.text()).toContain("psql meta-command");
  });

  it("prevents unauthenticated access and open redirects in goAction", async () => {
    // Unauthenticated -> UNAUTHENTICATED
    const unauthForm = new FormData();
    unauthForm.set("href", "/admin/orders");
    // เซสชันหมดอายุ/ยังไม่ล็อกอิน พากลับหน้าเข้าสู่ระบบแทนการโยน error ดิบ
    await expect(goAction(unauthForm)).rejects.toThrow("NEXT_REDIRECT:/staff/login?expired=1");

    // Log in as staff -> external or protocol-relative URLs fall back to /admin
    const login = new FormData();
    login.set("username", "admin");
    login.set("password", "changeme");
    await expect(staffLoginAction(null, login)).rejects.toThrow("NEXT_REDIRECT:/staff");

    const externalForm = new FormData();
    externalForm.set("href", "https://evil.example/phish");
    await expect(goAction(externalForm)).rejects.toThrow("NEXT_REDIRECT:/admin");

    const protoRelForm = new FormData();
    protoRelForm.set("href", "//evil.example/phish");
    await expect(goAction(protoRelForm)).rejects.toThrow("NEXT_REDIRECT:/admin");

    const safeForm = new FormData();
    safeForm.set("href", "/admin/orders");
    await expect(goAction(safeForm)).rejects.toThrow("NEXT_REDIRECT:/admin/orders");
  });
});
