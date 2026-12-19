import { test, expect } from "@playwright/test";
import { resetE2EDb, getSeededApplicants, e2ePool } from "./helpers";

async function login(page, code: string, phone = "0891234567") {
  await page.goto("/");
  await page.getByLabel("รหัสผู้สมัคร 11 หลัก").fill(code);
  await page.getByLabel(/เบอร์โทรติดต่อ/).fill(phone);
  await page.getByRole("button", { name: "เข้าสู่ระบบ" }).click();
  await expect(page).toHaveURL(/\/shop$/);
}

async function pickSizes(page) {
  for (let i = 0; i < 20; i++) {
    const card = page.locator(".card", { hasText: "ยังไม่ได้เลือก" }).first();
    if (!(await card.isVisible().catch(() => false))) break;
    await card.locator("div.flex.flex-wrap.gap-2 button").first().click();
  }
}

test.describe("ความทนทานต่อการใช้งานผิดจังหวะ", () => {
  test.beforeEach(async () => await resetE2EDb());

  test("กดยืนยันรัว ๆ ต้องได้ใบสั่งจองใบเดียว", async ({ page }) => {
    const [app] = await getSeededApplicants(1);
    await login(page, app.applicant_code);
    await pickSizes(page);
    await page.getByRole("button", { name: "ตรวจสอบรายการ" }).click();

    const confirm = page.getByRole("button", { name: "ยืนยัน และไปหน้าชำระเงิน" });
    await expect(confirm).toBeVisible();
    // ดับเบิลคลิก (ผู้ใช้สูงอายุมักกดซ้ำ) ต้องไม่เกิดใบซ้อน
    await confirm.dblclick();
    await expect(page).toHaveURL(/\/o\/\d{2}-\d{6}$/);

    const { rows } = await e2ePool.query(
      `SELECT count(*)::int n FROM "order" WHERE applicant_id = $1`, [app.id],
    );
    expect(rows[0].n).toBe(1);
  });

  test("เปิดสองแท็บพร้อมกัน สั่งจองได้ใบเดียว อีกแท็บขึ้นข้อความไทย", async ({ context }) => {
    const [app] = await getSeededApplicants(1);
    const t1 = await context.newPage();
    await login(t1, app.applicant_code);
    await pickSizes(t1);

    const t2 = await context.newPage();
    await t2.goto("/shop");
    await pickSizes(t2);

    for (const t of [t1, t2]) {
      await t.getByRole("button", { name: "ตรวจสอบรายการ" }).click();
      await expect(t.getByRole("button", { name: "ยืนยัน และไปหน้าชำระเงิน" })).toBeVisible();
    }
    await t1.getByRole("button", { name: "ยืนยัน และไปหน้าชำระเงิน" }).click();
    await expect(t1).toHaveURL(/\/o\/\d{2}-\d{6}$/);

    await t2.getByRole("button", { name: "ยืนยัน และไปหน้าชำระเงิน" }).click();
    await expect(t2.getByText(/ยังไม่ได้ชำระ|มีใบสั่งจอง/).first()).toBeVisible();

    const { rows } = await e2ePool.query(
      `SELECT count(*)::int n FROM "order" WHERE applicant_id = $1`, [app.id],
    );
    expect(rows[0].n).toBe(1);
  });

  test("รีเฟรชและกดย้อนกลับหลังสั่งจองแล้ว ไม่เกิดใบซ้ำ", async ({ page }) => {
    const [app] = await getSeededApplicants(1);
    await login(page, app.applicant_code);
    await pickSizes(page);
    await page.getByRole("button", { name: "ตรวจสอบรายการ" }).click();
    await page.getByRole("button", { name: "ยืนยัน และไปหน้าชำระเงิน" }).click();
    await expect(page).toHaveURL(/\/o\/\d{2}-\d{6}$/);

    await page.reload();
    await expect(page).toHaveURL(/\/o\/\d{2}-\d{6}$/);
    await page.goBack();
    await page.goForward();
    await page.reload();

    const { rows } = await e2ePool.query(
      `SELECT count(*)::int n FROM "order" WHERE applicant_id = $1`, [app.id],
    );
    expect(rows[0].n).toBe(1);
  });

  test("เซสชันหมดอายุกลางทาง ระบบพากลับไปล็อกอิน ไม่ค้างข้อมูลครึ่ง ๆ", async ({ page, context }) => {
    const [app] = await getSeededApplicants(1);
    await login(page, app.applicant_code);
    await pickSizes(page);

    // จำลองเซสชันหมดอายุ: ลบคุกกี้ทิ้งระหว่างทาง
    await context.clearCookies();

    await page.getByRole("button", { name: "ตรวจสอบรายการ" }).click();
    await page.getByRole("button", { name: "ยืนยัน และไปหน้าชำระเงิน" }).click();
    await expect(page.getByText(/หมดเวลาใช้งาน|กรอกรหัสใหม่|เข้าสู่ระบบ/).first()).toBeVisible();

    const { rows } = await e2ePool.query(
      `SELECT count(*)::int n FROM "order" WHERE applicant_id = $1`, [app.id],
    );
    expect(rows[0].n).toBe(0);
  });
});
