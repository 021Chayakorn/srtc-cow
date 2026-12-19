import { test, expect } from "@playwright/test";
import { resetE2EDb, getSeededApplicants, SAMPLE_PNG_BUFFER, e2ePool } from "./helpers";

async function loginApplicant(page, code: string, phone = "0891234567") {
  await page.goto("/");
  await page.getByLabel("รหัสผู้สมัคร 11 หลัก").fill(code);
  await page.getByLabel(/เบอร์โทรติดต่อ/).fill(phone);
  await page.getByRole("button", { name: "เข้าสู่ระบบ" }).click();
}

async function placeOrder(page) {
  await expect(page).toHaveURL(/\/shop$/);
  for (let i = 0; i < 20; i++) {
    const card = page.locator(".card", { hasText: "ยังไม่ได้เลือก" }).first();
    if (!(await card.isVisible().catch(() => false))) break;
    await card.locator("div.flex.flex-wrap.gap-2 button").first().click();
  }
  await page.getByRole("button", { name: "ตรวจสอบรายการ" }).click();
  await expect(page.getByRole("button", { name: "ยืนยัน และไปหน้าชำระเงิน" })).toBeVisible();
  await page.getByRole("button", { name: "ยืนยัน และไปหน้าชำระเงิน" }).click();
  await expect(page).toHaveURL(/\/o\/\d{2}-\d{6}$/);
  return page.url().split("/o/")[1];
}

test.describe("กรอกผิด/ข้อมูลผิดรูปแบบ", () => {
  test.beforeEach(async () => await resetE2EDb());

  test("รหัสว่าง เบอร์ผิดรูปแบบ และรหัสที่ไม่มีในระบบ ต้องขึ้นข้อความไทย ไม่โชว์ stack trace", async ({ page }) => {
    await page.goto("/");
    // เบอร์ผิดรูปแบบ
    await page.getByLabel("รหัสผู้สมัคร 11 หลัก").fill("20101900001");
    await page.getByLabel(/เบอร์โทรติดต่อ/).fill("012345678901");
    await page.getByRole("button", { name: "เข้าสู่ระบบ" }).click();
    const alert = page.locator('form [role="alert"]');
    await expect(alert).toContainText("เบอร์โทร");
    await expect(alert).not.toContainText("Error:");
    await expect(alert).not.toContainText("at ");

    // รหัสไม่มีในระบบ
    await page.getByLabel("รหัสผู้สมัคร 11 หลัก").fill("99999999999");
    await page.getByLabel(/เบอร์โทรติดต่อ/).fill("0891234567");
    await page.getByRole("button", { name: "เข้าสู่ระบบ" }).click();
    await expect(alert).toContainText("ไม่พบรหัสผู้สมัครนี้ในรายชื่อ");
  });

  test("ไฟล์สลิปผิดชนิดต้องถูกปฏิเสธพร้อมข้อความไทย", async ({ page }) => {
    const [app] = await getSeededApplicants(1);
    await loginApplicant(page, app.applicant_code);
    await placeOrder(page);

    await page.getByRole("button", { name: /โอนเงิน \(พร้อมเพย์ QR\)/ }).click();
    await page.getByRole("button", { name: "โอนเงินเรียบร้อยแล้ว" }).click();
    await page.locator('input[type="file"][name="slip"]').setInputFiles({
      name: "not-an-image.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("ข้อความธรรมดา ไม่ใช่รูป"),
    });
    await page.getByRole("button", { name: "ยืนยันส่งสลิป" }).click();
    await expect(page.getByText(/ไฟล์|รูป/).first()).toBeVisible();

    // ออเดอร์ต้องไม่ค้างครึ่ง ๆ กลาง ๆ : ยังเป็น PENDING_PAYMENT และไม่มีไฟล์แนบ
    const { rows } = await e2ePool.query(
      `SELECT o.status::text, p.slip_file_id
         FROM "order" o LEFT JOIN payment p ON p.order_id = o.id
        WHERE o.applicant_id = $1`,
      [app.id],
    );
    expect(rows[0].status).toBe("PENDING_PAYMENT");
    expect(rows[0].slip_file_id ?? null).toBeNull();
  });

  test("ไฟล์นามสกุลรูปแต่เนื้อในไม่ใช่รูป ต้องถูกปฏิเสธ (ตรวจ magic bytes)", async ({ page }) => {
    const [app] = await getSeededApplicants(1);
    await loginApplicant(page, app.applicant_code);
    await placeOrder(page);
    await page.getByRole("button", { name: /โอนเงิน \(พร้อมเพย์ QR\)/ }).click();
    await page.getByRole("button", { name: "โอนเงินเรียบร้อยแล้ว" }).click();
    await page.locator('input[type="file"][name="slip"]').setInputFiles({
      name: "fake.png",
      mimeType: "image/png",
      buffer: Buffer.from("MZ not a png at all"),
    });
    await page.getByRole("button", { name: "ยืนยันส่งสลิป" }).click();
    await expect(page.getByText(/ไฟล์|รูป/).first()).toBeVisible();
    const { rows } = await e2ePool.query(
      `SELECT status::text FROM "order" WHERE applicant_id = $1`, [app.id],
    );
    expect(rows[0].status).toBe("PENDING_PAYMENT");
  });
});

test.describe("ความปลอดภัย", () => {
  test.beforeEach(async () => await resetE2EDb());

  test("นักเรียน A เปิดใบสั่งจอง/ใบเสร็จของ B ไม่ได้", async ({ page }) => {
    const [a, b] = await getSeededApplicants(2);
    await loginApplicant(page, a.applicant_code, "0890000011");
    const orderA = await placeOrder(page);

    // สลับเป็นนักเรียน B แล้วลองเปิดของ A
    await page.getByRole("button", { name: /ออก/ }).first().click();
    await loginApplicant(page, b.applicant_code, "0890000022");
    await expect(page).toHaveURL(/\/shop$/);

    // ระบบต้องไม่แสดงใบของคนอื่น แต่พากลับหน้าของตัวเอง
    await page.goto(`/o/${orderA}`);
    await expect(page).toHaveURL(/\/shop$/);
    await expect(page.getByText(b.full_name)).toBeVisible();

    await page.goto(`/o/${orderA}/receipt`);
    await expect(page).not.toHaveURL(new RegExp(`${orderA}`));
    await expect(page.locator("body")).not.toContainText(a.full_name);
  });

  test("ยังไม่ล็อกอิน เรียกหน้าเจ้าหน้าที่/แอดมินไม่ได้", async ({ page }) => {
    for (const path of ["/staff", "/admin", "/admin/settings", "/admin/dev", "/admin/backup"]) {
      const res = await page.goto(path);
      expect(res!.url()).toMatch(/\/staff\/login|\/$/);
    }
  });

  test("นักเรียนที่ล็อกอินแล้ว เรียก API/หน้าแอดมินไม่ได้", async ({ page }) => {
    const [a] = await getSeededApplicants(1);
    await loginApplicant(page, a.applicant_code);
    await expect(page).toHaveURL(/\/shop$/);

    const backup = await page.request.get("/api/admin/backup");
    expect(backup.status()).toBeGreaterThanOrEqual(400);

    const reset = await page.request.post("/api/admin/reset", { data: {} });
    expect(reset.status()).toBeGreaterThanOrEqual(400);

    await page.goto("/admin");
    expect(page.url()).toMatch(/\/staff\/login|\/$/);
  });

  test("ล็อกอินด้วยรหัสจริงแต่เบอร์มั่วไม่ผ่าน (ผูกเบอร์ครั้งแรกแล้วเปลี่ยนไม่ได้)", async ({ page }) => {
    const [a] = await getSeededApplicants(1);
    await loginApplicant(page, a.applicant_code, "0811111111");
    await expect(page).toHaveURL(/\/shop$/);
    await page.getByRole("button", { name: /ออก/ }).first().click();

    await loginApplicant(page, a.applicant_code, "0822222222");
    await expect(page.locator('form [role="alert"]')).toContainText(/เบอร์/);
    await expect(page).not.toHaveURL(/\/shop$/);
  });

  test("SQL injection และ XSS ในช่องค้นหาไม่ทำงาน", async ({ page }) => {
    await page.goto("/staff/login");
    await page.getByLabel("ชื่อผู้ใช้").fill("admin");
    await page.getByLabel("รหัสผ่าน").fill("changeme");
    await page.getByRole("button", { name: "เข้าสู่ระบบ" }).click();
    await expect(page).toHaveURL(/\/staff$/);

    const payloads = ["' OR 1=1 --", "'; DROP TABLE \"order\"; --", "<script>window.__xss=1</script>"];
    for (const p of payloads) {
      await page.goto(`/staff?tab=list&q=${encodeURIComponent(p)}`);
      await expect(page.locator("body")).toBeVisible();
      expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();
    }
    // ตารางยังอยู่ครบ
    const { rows } = await e2ePool.query(`SELECT count(*)::int AS n FROM applicant`);
    expect(rows[0].n).toBeGreaterThan(1000);
  });

  test("หลายคนใช้ IP เดียวกันไม่โดนบล็อกทั้งกลุ่ม", async ({ page, context }) => {
    const apps = await getSeededApplicants(6);
    // คนแรกกรอกรหัสผ่านผิดรัว ๆ (คนละรหัสผู้สมัคร)
    for (let i = 0; i < 8; i++) {
      await page.goto("/");
      await page.getByLabel("รหัสผู้สมัคร 11 หลัก").fill("99999999999");
      await page.getByLabel(/เบอร์โทรติดต่อ/).fill("0891234567");
      await page.getByRole("button", { name: "เข้าสู่ระบบ" }).click();
      await expect(page.locator('form [role="alert"]')).toBeVisible();
    }
    // คนถัดไปจาก IP เดียวกันต้องยังล็อกอินได้
    const other = await context.newPage();
    await loginApplicant(other, apps[5].applicant_code, "0890000099");
    await expect(other).toHaveURL(/\/shop$/);
  });
});
