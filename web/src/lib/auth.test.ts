import { describe, it, expect, vi, beforeEach } from "vitest";
import { createHash } from "node:crypto";

const mockCookieStore = {
  get: vi.fn(),
  set: vi.fn(),
  delete: vi.fn(),
};

const mockHeaderStore = {
  get: vi.fn(),
};

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => mockCookieStore),
  headers: vi.fn(async () => mockHeaderStore),
}));

vi.mock("./db", () => {
  // liveOne/liveQuery ใช้ mock ตัวเดียวกับ one/query เทสต์เดิมจึงครอบคลุมทั้งสองทาง
  const one = vi.fn();
  const query = vi.fn();
  return {
    one,
    query,
    liveOne: one,
    liveQuery: query,
    pool: { query: vi.fn().mockResolvedValue({ rows: [] }) },
    isTestMode: vi.fn().mockResolvedValue(false),
  };
});

import { one, query } from "./db";
import {
  staffLogin,
  getStaff,
  requireStaff,
  isAdmin,
  staffLogout,
  applicantLogin,
  getApplicant,
  applicantLogout,
  audit,
} from "./auth";

const mockOne = vi.mocked(one);
const mockQuery = vi.mocked(query);
const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

describe("auth", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockHeaderStore.get.mockImplementation((name: string) => {
      if (name === "x-forwarded-for") return "203.0.113.10, 10.0.0.1";
      if (name === "user-agent") return "Vitest/1.0";
      return null;
    });
  });

  describe("isAdmin", () => {
    it("returns true only when session contains ADMIN role", () => {
      expect(isAdmin({ staffId: 1, username: "a", fullName: "A", roles: ["ADMIN"] })).toBe(true);
      expect(isAdmin({ staffId: 2, username: "t", fullName: "T", roles: ["TEACHER", "FINANCE"] })).toBe(false);
      expect(isAdmin(null)).toBe(false);
    });
  });

  describe("staffLogin", () => {
    it("logs failed attempt and returns null when credentials do not match", async () => {
      mockOne
        .mockResolvedValueOnce({ value: { max_fail: 5, lock_minutes: 15 } })
        .mockResolvedValueOnce({ cnt: 0 })
        .mockResolvedValueOnce(null);
      mockQuery.mockResolvedValueOnce([]);

      const res = await staffLogin("  admin  ", "wrong");

      expect(res).toBeNull();
      expect(mockOne).toHaveBeenLastCalledWith(expect.any(String), ["admin", "wrong"]);
      expect(mockQuery).toHaveBeenCalledWith(
        expect.stringContaining("INSERT INTO login_attempt"),
        ["admin", "203.0.113.10", false],
      );
      expect(mockCookieStore.set).not.toHaveBeenCalled();
    });

    it("throws lockout error when failed attempts reach max_fail", async () => {
      mockOne
        .mockResolvedValueOnce({ value: { max_fail: 5, lock_minutes: 15 } })
        .mockResolvedValueOnce({ cnt: 5 });

      await expect(staffLogin("admin", "secret")).rejects.toThrow("ลองเข้าสู่ระบบผิดเกินกำหนด");
      expect(mockCookieStore.set).not.toHaveBeenCalled();
    });

    it("creates session, updates last_login_at, and sets httpOnly cookie on success", async () => {
      const staff = { id: 4, username: "admin", full_name: "ผู้ดูแลระบบ" };
      mockOne
        .mockResolvedValueOnce({ value: { max_fail: 5, lock_minutes: 15 } })
        .mockResolvedValueOnce({ cnt: 0 })
        .mockResolvedValueOnce(staff);
      mockQuery.mockResolvedValue([]);

      const res = await staffLogin(" admin ", "secret");

      expect(res).toEqual(staff);
      expect(mockCookieStore.set).toHaveBeenCalledWith(
        "srtc_staff",
        expect.stringMatching(/^[0-9a-f]{64}$/),
        { httpOnly: true, sameSite: "lax", secure: false, path: "/", maxAge: 86400 },
      );

      const token = mockCookieStore.set.mock.calls[0][1] as string;
      expect(mockQuery).toHaveBeenCalledWith(
        expect.stringContaining("INSERT INTO auth_session"),
        [4, sha256(token), "203.0.113.10", "Vitest/1.0"],
      );
      expect(mockQuery).toHaveBeenCalledWith(
        expect.stringContaining("UPDATE staff_user SET last_login_at"),
        [4],
      );
    });
  });

  describe("getStaff & requireStaff", () => {
    it("returns null when staff cookie is missing", async () => {
      mockCookieStore.get.mockReturnValueOnce(undefined);

      await expect(getStaff()).resolves.toBeNull();
      expect(mockOne).not.toHaveBeenCalled();
    });

    it("returns mapped StaffSession when token is valid", async () => {
      mockCookieStore.get.mockReturnValueOnce({ value: "raw-token" });
      mockOne.mockResolvedValueOnce({
        id: 4,
        username: "fin01",
        full_name: "การเงิน",
        roles: ["FINANCE"],
      });

      await expect(getStaff()).resolves.toEqual({
        staffId: 4,
        username: "fin01",
        fullName: "การเงิน",
        roles: ["FINANCE"],
      });
      expect(mockOne).toHaveBeenCalledWith(expect.any(String), [sha256("raw-token")]);
    });

    it("requireStaff throws UNAUTHENTICATED when no staff session", async () => {
      mockCookieStore.get.mockReturnValueOnce(undefined);

      await expect(requireStaff()).rejects.toThrow("UNAUTHENTICATED");
    });

    it("requireStaff throws FORBIDDEN when role does not match", async () => {
      mockCookieStore.get.mockReturnValueOnce({ value: "raw-token" });
      mockOne.mockResolvedValueOnce({
        id: 4,
        username: "teacher1",
        full_name: "ครู",
        roles: ["TEACHER"],
      });

      await expect(requireStaff(["ADMIN", "FINANCE"])).rejects.toThrow("FORBIDDEN");
    });

    it("requireStaff returns session when role matches", async () => {
      mockCookieStore.get.mockReturnValueOnce({ value: "raw-token" });
      mockOne.mockResolvedValueOnce({
        id: 4,
        username: "fin01",
        full_name: "การเงิน",
        roles: ["FINANCE"],
      });

      await expect(requireStaff(["ADMIN", "FINANCE"])).resolves.toEqual({
        staffId: 4,
        username: "fin01",
        fullName: "การเงิน",
        roles: ["FINANCE"],
      });
    });
  });

  describe("staffLogout", () => {
    it("revokes session in DB when cookie exists and deletes cookie", async () => {
      mockCookieStore.get.mockReturnValueOnce({ value: "tok-1" });
      mockQuery.mockResolvedValueOnce([]);

      await staffLogout();

      expect(mockQuery).toHaveBeenCalledWith(
        expect.stringContaining("UPDATE auth_session SET revoked_at"),
        [sha256("tok-1")],
      );
      expect(mockCookieStore.delete).toHaveBeenCalledWith("srtc_staff");
    });

    it("only deletes cookie when no token is present", async () => {
      mockCookieStore.get.mockReturnValueOnce(undefined);

      await staffLogout();

      expect(mockQuery).not.toHaveBeenCalled();
      expect(mockCookieStore.delete).toHaveBeenCalledWith("srtc_staff");
    });
  });

  describe("applicantLogin, getApplicant, applicantLogout", () => {
    it("returns null on invalid applicant code", async () => {
      mockOne
        .mockResolvedValueOnce({ value: { max_fail: 5, lock_minutes: 15 } })
        .mockResolvedValueOnce({ cnt: 0 })
        .mockResolvedValueOnce(null);
      mockQuery.mockResolvedValueOnce([]);

      await expect(applicantLogin(" 690001 ")).resolves.toBeNull();
      expect(mockQuery).toHaveBeenCalledWith(
        expect.stringContaining("INSERT INTO login_attempt"),
        ["690001", "203.0.113.10", false],
      );
    });

    it("binds phone on first login and sets 7-day applicant cookie", async () => {
      const app = {
        id: 12,
        applicant_code: "690001",
        full_name: "สมชาย ใจดี",
        department_id: 2,
        dept_name: "ช่างยนต์",
        level_name: "ปวช.",
        phone: null,
        phone_bound_at: null,
      };
      mockOne
        .mockResolvedValueOnce({ value: { max_fail: 5, lock_minutes: 15 } })
        .mockResolvedValueOnce({ cnt: 0 })
        .mockResolvedValueOnce(app);
      mockQuery.mockResolvedValue([]);

      const res = await applicantLogin("690001", " 0891234567 ");

      expect(res).toEqual(app);
      expect(mockQuery).toHaveBeenCalledWith(
        expect.stringContaining("UPDATE applicant SET phone"),
        [12, "0891234567"],
      );
      expect(mockCookieStore.set).toHaveBeenCalledWith(
        "srtc_app",
        expect.stringMatching(/^[0-9a-f]{64}$/),
        { httpOnly: true, sameSite: "lax", secure: false, path: "/", maxAge: 86400 * 7 },
      );
    });

    it("rejects login when applicant already bound a different phone number", async () => {
      const app = {
        id: 12,
        applicant_code: "690001",
        full_name: "สมชาย ใจดี",
        department_id: 2,
        dept_name: "ช่างยนต์",
        level_name: "ปวช.",
        phone: "0891234567",
        phone_bound_at: "2026-12-08T00:00:00Z",
      };
      mockOne
        .mockResolvedValueOnce({ value: { max_fail: 5, lock_minutes: 15 } })
        .mockResolvedValueOnce({ cnt: 0 })
        .mockResolvedValueOnce(app);
      mockQuery.mockResolvedValue([]);

      await expect(applicantLogin("690001", "0800000000")).rejects.toThrow("เบอร์โทรไม่ตรงกับที่ลงทะเบียนไว้");
      expect(mockCookieStore.set).not.toHaveBeenCalled();
    });

    it("skips phone update when phone is blank and not yet bound", async () => {
      const app = {
        id: 12,
        applicant_code: "690001",
        full_name: "สมชาย ใจดี",
        department_id: 2,
        dept_name: "ช่างยนต์",
        level_name: "ปวช.",
        phone: null,
        phone_bound_at: null,
      };
      mockOne
        .mockResolvedValueOnce({ value: { max_fail: 5, lock_minutes: 15 } })
        .mockResolvedValueOnce({ cnt: 0 })
        .mockResolvedValueOnce(app);
      mockQuery.mockResolvedValue([]);

      await applicantLogin("690001", "   ");

      const updateCalls = mockQuery.mock.calls.filter(([sql]) =>
        String(sql).includes("UPDATE applicant SET phone"),
      );
      expect(updateCalls).toHaveLength(0);
    });

    it("getApplicant maps DB row to ApplicantSession", async () => {
      mockCookieStore.get.mockReturnValueOnce({ value: "app-tok" });
      mockOne.mockResolvedValueOnce({
        id: 12,
        applicant_code: "690001",
        full_name: "สมชาย ใจดี",
        department_id: 2,
        dept_name: "ช่างยนต์",
        level_name: "ปวช.",
      });

      await expect(getApplicant()).resolves.toEqual({
        applicantId: 12,
        applicantCode: "690001",
        fullName: "สมชาย ใจดี",
        departmentId: 2,
        departmentName: "ช่างยนต์",
        levelName: "ปวช.",
      });
    });

    it("applicantLogout revokes token and deletes cookie", async () => {
      mockCookieStore.get.mockReturnValueOnce({ value: "app-tok" });
      mockQuery.mockResolvedValueOnce([]);

      await applicantLogout();

      expect(mockQuery).toHaveBeenCalledWith(
        expect.stringContaining("UPDATE auth_session SET revoked_at"),
        [sha256("app-tok")],
      );
      expect(mockCookieStore.delete).toHaveBeenCalledWith("srtc_app");
    });
  });

  describe("audit", () => {
    it("records STAFF, APPLICANT, or SYSTEM actor and serializes data", async () => {
      mockQuery.mockResolvedValue([]);

      await audit("ORDER_APPROVED", {
        staffId: 3,
        entity: "order",
        entityId: 101,
        data: { amount: 500 },
      });

      expect(mockQuery).toHaveBeenLastCalledWith(
        expect.stringContaining("INSERT INTO audit_log"),
        ["STAFF", 3, null, "ORDER_APPROVED", "order", "101", '{"amount":500}', "203.0.113.10"],
      );

      await audit("SLIP_UPLOADED", { applicantId: 20 });
      expect(mockQuery).toHaveBeenLastCalledWith(
        expect.stringContaining("INSERT INTO audit_log"),
        ["APPLICANT", null, 20, "SLIP_UPLOADED", null, null, null, "203.0.113.10"],
      );

      await audit("AUTO_EXPIRE");
      expect(mockQuery).toHaveBeenLastCalledWith(
        expect.stringContaining("INSERT INTO audit_log"),
        ["SYSTEM", null, null, "AUTO_EXPIRE", null, null, null, "203.0.113.10"],
      );
    });
  });
});
