import { test, expect } from "@playwright/test";
import { resetE2EDb, getSeededApplicant, SAMPLE_PNG_BUFFER } from "./helpers";

// จอมือถือ: ผู้ปกครอง/นักเรียนส่วนใหญ่ใช้โทรศัพท์ (ใช้ chromium จำลองจอเล็ก)
test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  deviceScaleFactor: 3,
});

test.describe("จอมือถือ: เส้นทางนักเรียน/ผู้ปกครอง", () => {
  test.beforeEach(async () => {
    await resetE2EDb();
  });

  test("สั่งจอง เลือกโอนเงิน แนบสลิป และดูสถานะได้บนมือถือ", async ({ page }) => {
    const applicant = await getSeededApplicant();

    await page.goto("/");
    await page.getByLabel("รหัสผู้สมัคร 11 หลัก").fill(applicant.applicant_code);
    await page.getByLabel(/เบอร์โทรติดต่อ/).fill("0891234567");
    await page.getByRole("button", { name: "เข้าสู่ระบบ" }).click();
    await expect(page).toHaveURL(/\/shop$/);

    // เลือกไซซ์ให้รายการที่ยังไม่ได้เลือก (ส่วนใหญ่คือของบังคับซื้อ)
    for (let i = 0; i < 20; i++) {
      const card = page.locator(".card", { hasText: "ยังไม่ได้เลือก" }).first();
      if (!(await card.isVisible().catch(() => false))) break;
      await card.locator("div.flex.flex-wrap.gap-2 button").first().click();
    }

    await page.getByRole("button", { name: "ตรวจสอบรายการ" }).click();
    await expect(page.getByRole("button", { name: "ยืนยัน และไปหน้าชำระเงิน" })).toBeVisible();
    await page.getByRole("button", { name: "ยืนยัน และไปหน้าชำระเงิน" }).click();
    await expect(page).toHaveURL(/\/o\/\d{2}-\d{6}$/);

    await page.getByRole("button", { name: /โอนเงิน \(พร้อมเพย์ QR\)/ }).click();
    // QR ต้องขึ้นและล็อกยอดไว้
    await expect(page.locator('img[src^="data:image/png;base64,"]')).toBeVisible();

    await page.getByRole("button", { name: "โอนเงินเรียบร้อยแล้ว" }).click();
    await page.locator('input[type="file"][name="slip"]').setInputFiles({
      name: "slip.png",
      mimeType: "image/png",
      buffer: SAMPLE_PNG_BUFFER,
    });
    await page.getByRole("button", { name: "ยืนยันส่งสลิป" }).click();
    await expect(page.getByText("รอตรวจสลิป").first()).toBeVisible();
  });

  test("เลือกเงินสดแล้วบอกให้ไปติดต่องานสหการ", async ({ page }) => {
    const applicant = await getSeededApplicant();

    await page.goto("/");
    await page.getByLabel("รหัสผู้สมัคร 11 หลัก").fill(applicant.applicant_code);
    await page.getByLabel(/เบอร์โทรติดต่อ/).fill("0891234567");
    await page.getByRole("button", { name: "เข้าสู่ระบบ" }).click();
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

    await page.getByRole("button", { name: /เงินสด/ }).first().click();
    await expect(page.getByText(/งานสหการ/).first()).toBeVisible();
  });
});
