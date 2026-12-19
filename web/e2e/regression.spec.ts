import { test, expect, type Page } from "@playwright/test";
import { resetE2EDb, getSeededApplicants, SAMPLE_PNG_BUFFER } from "./helpers";

async function loginAndCreateOrder(page: Page, applicantCode: string) {
  await page.goto("/");
  await page.getByLabel("รหัสผู้สมัคร 11 หลัก").fill(applicantCode);
  await page.getByLabel(/เบอร์โทรติดต่อ/).fill("0891234567");
  await page.getByRole("button", { name: "เข้าสู่ระบบ" }).click();
  await expect(page).toHaveURL(/\/shop$/);

  const missingCount = await page.getByText("ยังไม่ได้เลือก").count();
  for (let i = 0; i < missingCount; i++) {
    const card = page.locator(".card", { hasText: "ยังไม่ได้เลือก" }).first();
    await card.locator("div.flex.flex-wrap.gap-2 button").first().click();
  }

  const summaryText = await page.getByText(/^(รวม|เลือกแล้ว) \d+ รายการ$/).textContent();
  if (summaryText?.includes(" 0 รายการ")) {
    await page.getByRole("button", { name: /^เพิ่มจำนวน / }).first().click();
    const stillMissing = page.locator(".card", { hasText: "ยังไม่ได้เลือก" }).first();
    if (await stillMissing.isVisible()) {
      await stillMissing.locator("div.flex.flex-wrap.gap-2 button").first().click();
    }
  }

  await page.getByRole("button", { name: "ตรวจสอบรายการ" }).click();
  const dialog = page.getByRole("dialog", { name: "ทวนรายการก่อนยืนยัน" });
  await dialog.getByRole("button", { name: "ยืนยัน และไปหน้าชำระเงิน" }).click();
  await expect(page).toHaveURL(/\/o\/\d{2}-\d{6}$/);
  return page.url().split("/o/")[1];
}

test.describe("Regression Suite: Auth Guards, Duplicate Slips, Cancel/Re-order & Rejection Loop", () => {
  test.beforeEach(async () => {
    await resetE2EDb();
  });

  test("enforces route guards for unauthenticated users and blocks non-admin staff from /admin", async ({
    page,
  }) => {
    // Unauthenticated redirects
    await page.goto("/shop");
    await expect(page).toHaveURL(/\/$/);

    await page.goto("/staff");
    await expect(page).toHaveURL(/\/staff\/login$/);

    await page.goto("/admin");
    await expect(page).toHaveURL(/\/staff\/login$/);

    // Log in as non-admin staff (teacher)
    await page.getByLabel("ชื่อผู้ใช้").fill("teacher");
    await page.getByLabel("รหัสผ่าน").fill("changeme");
    await page.getByRole("button", { name: "เข้าสู่ระบบ" }).click();
    await expect(page).toHaveURL(/\/staff$/);

    // Non-admin staff must be redirected back to /staff when visiting /admin
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/staff$/);
  });

  test("shows duplicate slip warning banner on /staff when two orders upload the identical slip", async ({
    browser,
  }) => {
    const [app1, app2] = await getSeededApplicants(2);

    // Applicant 1 uploads slip
    const ctx1 = await browser.newContext();
    const page1 = await ctx1.newPage();
    const orderNo1 = await loginAndCreateOrder(page1, app1.applicant_code);
    await page1.getByRole("button", { name: /โอนเงิน \(พร้อมเพย์ QR\)/ }).click();
    await page1.getByRole("button", { name: "โอนเงินเรียบร้อยแล้ว" }).click();
    await page1.locator('input[type="file"][name="slip"]').setInputFiles({
      name: "dup.png",
      mimeType: "image/png",
      buffer: SAMPLE_PNG_BUFFER,
    });
    await page1.getByRole("button", { name: "ยืนยันส่งสลิป" }).click();
    await expect(page1.getByText("รอตรวจสลิป").first()).toBeVisible();

    // Applicant 2 uploads the exact same slip bytes
    const ctx2 = await browser.newContext();
    const page2 = await ctx2.newPage();
    const orderNo2 = await loginAndCreateOrder(page2, app2.applicant_code);
    await page2.getByRole("button", { name: /โอนเงิน \(พร้อมเพย์ QR\)/ }).click();
    await page2.getByRole("button", { name: "โอนเงินเรียบร้อยแล้ว" }).click();
    await page2.locator('input[type="file"][name="slip"]').setInputFiles({
      name: "dup-copy.png",
      mimeType: "image/png",
      buffer: SAMPLE_PNG_BUFFER,
    });
    await page2.getByRole("button", { name: "ยืนยันส่งสลิป" }).click();
    await expect(page2.getByText("รอตรวจสลิป").first()).toBeVisible();

    // Staff views /staff and must see duplicate slip warning referencing both orders
    const staffCtx = await browser.newContext();
    const staffPage = await staffCtx.newPage();
    await staffPage.goto("/staff/login");
    await staffPage.getByLabel("ชื่อผู้ใช้").fill("finance");
    await staffPage.getByLabel("รหัสผ่าน").fill("changeme");
    await staffPage.getByRole("button", { name: "เข้าสู่ระบบ" }).click();
    await expect(staffPage).toHaveURL(/\/staff$/);

    // ป้ายเตือนสลิปซ้ำบนการ์ดแต่ละใบ (ข้อความเต็มอยู่ใน tooltip)
    await expect(staffPage.locator(`[title*="สลิปซ้ำกับ"][title*="${orderNo2}"]`)).toBeVisible();
    await expect(staffPage.locator(`[title*="สลิปซ้ำกับ"][title*="${orderNo1}"]`)).toBeVisible();

    await ctx1.close();
    await ctx2.close();
    await staffCtx.close();
  });

  test("allows an applicant to place a new order after cancelling their previous pending order", async ({
    page,
  }) => {
    const [app1] = await getSeededApplicants(1);

    // First order -> choose transfer -> cancel
    const firstOrderNo = await loginAndCreateOrder(page, app1.applicant_code);
    await page.getByRole("button", { name: /โอนเงิน \(พร้อมเพย์ QR\)/ }).click();
    await page.getByRole("button", { name: "ยกเลิกใบสั่งจองนี้" }).click();
    await expect(page).toHaveURL(/\/shop$/);

    // Immediately place a second order -> must succeed with a new order number
    const missingCount = await page.getByText("ยังไม่ได้เลือก").count();
    for (let i = 0; i < missingCount; i++) {
      const card = page.locator(".card", { hasText: "ยังไม่ได้เลือก" }).first();
      await card.locator("div.flex.flex-wrap.gap-2 button").first().click();
    }
    const summaryText = await page.getByText(/^(รวม|เลือกแล้ว) \d+ รายการ$/).textContent();
    if (summaryText?.includes(" 0 รายการ")) {
      await page.getByRole("button", { name: /^เพิ่มจำนวน / }).first().click();
    }
    await page.getByRole("button", { name: "ตรวจสอบรายการ" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "ยืนยัน และไปหน้าชำระเงิน" }).click();
    await expect(page).toHaveURL(/\/o\/\d{2}-\d{6}$/);

    const secondOrderNo = page.url().split("/o/")[1];
    expect(secondOrderNo).not.toBe(firstOrderNo);
  });

  test("returns rejected slip order to PENDING_PAYMENT so applicant can re-upload a new slip", async ({
    browser,
  }) => {
    const [app1] = await getSeededApplicants(1);

    const appCtx = await browser.newContext();
    const appPage = await appCtx.newPage();
    const orderNo = await loginAndCreateOrder(appPage, app1.applicant_code);
    await appPage.getByRole("button", { name: /โอนเงิน \(พร้อมเพย์ QR\)/ }).click();
    await appPage.getByRole("button", { name: "โอนเงินเรียบร้อยแล้ว" }).click();
    await appPage.locator('input[type="file"][name="slip"]').setInputFiles({
      name: "blurry.png",
      mimeType: "image/png",
      buffer: SAMPLE_PNG_BUFFER,
    });
    await appPage.getByRole("button", { name: "ยืนยันส่งสลิป" }).click();
    await expect(appPage.getByText("รอตรวจสลิป").first()).toBeVisible();

    // Staff rejects slip
    const staffCtx = await browser.newContext();
    const staffPage = await staffCtx.newPage();
    await staffPage.goto("/staff/login");
    await staffPage.getByLabel("ชื่อผู้ใช้").fill("teacher");
    await staffPage.getByLabel("รหัสผ่าน").fill("changeme");
    await staffPage.getByRole("button", { name: "เข้าสู่ระบบ" }).click();
    await expect(staffPage.getByText(orderNo)).toBeVisible();

    // กด "ปฏิเสธ" เพื่อเปิดฟอร์มก่อน แล้วค่อยกรอกเหตุผลและยืนยัน
    await staffPage.getByText("ปฏิเสธ", { exact: true }).first().click();
    await staffPage.getByLabel("เหตุผลที่ปฏิเสธ").fill("ภาพเบลอ");
    await staffPage.getByRole("button", { name: "ยืนยันปฏิเสธ" }).click();
    // รอให้ระบบบันทึกผลก่อน แล้วเปิดแท็บสลิป (คิวว่างแล้วระบบจะเด้งไปแท็บอื่นให้)
    await expect(staffPage.getByText(orderNo)).toBeHidden();
    await staffPage.goto("/staff?tab=slips");
    await expect(staffPage.getByText("ไม่มีสลิปค้างตรวจ")).toBeVisible();

    // Applicant reloads -> back to PENDING_PAYMENT and can re-upload
    await appPage.reload();
    await expect(appPage.getByRole("button", { name: "โอนเงินเรียบร้อยแล้ว" })).toBeVisible();
    await appPage.getByRole("button", { name: "โอนเงินเรียบร้อยแล้ว" }).click();
    await appPage.locator('input[type="file"][name="slip"]').setInputFiles({
      name: "clear-slip.png",
      mimeType: "image/png",
      buffer: SAMPLE_PNG_BUFFER,
    });
    await appPage.getByRole("button", { name: "ยืนยันส่งสลิป" }).click();
    await expect(appPage.getByText("รอตรวจสลิป").first()).toBeVisible();

    // Staff sees the re-uploaded slip back in queue
    await staffPage.reload();
    await expect(staffPage.getByText(orderNo)).toBeVisible();

    await appCtx.close();
    await staffCtx.close();
  });
});
