import { test, expect, type Page } from "@playwright/test";
import { resetE2EDb, getSeededApplicant, SAMPLE_PNG_BUFFER } from "./helpers";

async function loginApplicantAndCreateOrder(page: Page, applicantCode: string) {
  await page.goto("/");
  await page.getByLabel("รหัสผู้สมัคร 11 หลัก").fill(applicantCode);
  await page.getByLabel(/เบอร์โทรติดต่อ/).fill("0891234567");
  await page.getByRole("button", { name: "เข้าสู่ระบบ" }).click();
  await expect(page).toHaveURL(/\/shop$/);

  // Pick a size for any pre-selected required items that show "ยังไม่ได้เลือก"
  const missingSizeBadges = page.getByText("ยังไม่ได้เลือก");
  const missingCount = await missingSizeBadges.count();
  for (let i = 0; i < missingCount; i++) {
    const card = page.locator(".card", { hasText: "ยังไม่ได้เลือก" }).first();
    // Click the first size button inside this card
    await card.locator("div.flex.flex-wrap.gap-2 button").first().click();
  }

  // Also increment the first item if total chosen is 0
  const summaryText = await page.getByText(/^(รวม|เลือกแล้ว) \d+ รายการ$/).textContent();
  if (summaryText?.includes(" 0 รายการ")) {
    await page.getByRole("button", { name: /^เพิ่มจำนวน / }).first().click();
    const stillMissing = page.locator(".card", { hasText: "ยังไม่ได้เลือก" }).first();
    if (await stillMissing.isVisible()) {
      await stillMissing.locator("div.flex.flex-wrap.gap-2 button").first().click();
    }
  }

  // Review & confirm order
  await page.getByRole("button", { name: "ตรวจสอบรายการ" }).click();
  const dialog = page.getByRole("dialog", { name: "ทวนรายการก่อนยืนยัน" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "ยืนยัน และไปหน้าชำระเงิน" }).click();

  await expect(page).toHaveURL(/\/o\/\d{2}-\d{6}$/);
  return page.url().split("/o/")[1];
}

test.describe("E2E: SRTC Uniform Ordering System (Real Browser + Real Postgres)", () => {
  test.beforeEach(async () => {
    await resetE2EDb();
  });

  test("shows Thai validation alert on invalid applicant code", async ({ page }) => {
    await page.goto("/");
    await page.getByLabel("รหัสผู้สมัคร 11 หลัก").fill("99999999999");
    await page.getByLabel(/เบอร์โทรติดต่อ/).fill("0891234567");
    await page.getByRole("button", { name: "เข้าสู่ระบบ" }).click();

    await expect(page.locator('form [role="alert"]')).toContainText("ไม่พบรหัสผู้สมัครนี้ในรายชื่อ");
  });

  test("complete E2E journey: Applicant orders & uploads slip -> Staff approves -> Applicant views receipt -> Admin sees dashboard", async ({
    browser,
  }) => {
    const applicant = await getSeededApplicant();

    // 1) Applicant context: login, order, choose PromptPay transfer, upload slip
    const applicantCtx = await browser.newContext();
    const applicantPage = await applicantCtx.newPage();

    const orderNo = await loginApplicantAndCreateOrder(applicantPage, applicant.applicant_code);
    await expect(applicantPage.getByText(applicant.full_name)).toBeVisible();

    // Choose PromptPay QR transfer
    await applicantPage.getByRole("button", { name: /โอนเงิน \(พร้อมเพย์ QR\)/ }).click();
    await expect(applicantPage.locator('img[src^="data:image/png;base64,"]')).toBeVisible();

    // Upload slip PNG
    await applicantPage.getByRole("button", { name: "โอนเงินเรียบร้อยแล้ว" }).click();
    await applicantPage.locator('input[type="file"][name="slip"]').setInputFiles({
      name: "e2e-slip.png",
      mimeType: "image/png",
      buffer: SAMPLE_PNG_BUFFER,
    });
    await applicantPage.getByRole("button", { name: "ยืนยันส่งสลิป" }).click();

    // Status should now be SLIP_REVIEW ("รอตรวจสลิป")
    await expect(applicantPage.getByText("รอตรวจสลิป").first()).toBeVisible();

    // 2) Staff context: login as admin, verify slip appears, approve & issue receipt
    const staffCtx = await browser.newContext();
    const staffPage = await staffCtx.newPage();

    await staffPage.goto("/staff/login");
    await staffPage.getByLabel("ชื่อผู้ใช้").fill("admin");
    await staffPage.getByLabel("รหัสผ่าน").fill("changeme");
    await staffPage.getByRole("button", { name: "เข้าสู่ระบบ" }).click();
    await expect(staffPage).toHaveURL(/\/staff$/);

    await expect(staffPage.getByText("สลิปรอตรวจ", { exact: false }).first()).toBeVisible();
    await expect(staffPage.getByText(orderNo)).toBeVisible();

    // Approve slip
    await staffPage.getByRole("button", { name: "อนุมัติ", exact: true }).click();
    // รอให้ระบบออกใบเสร็จเสร็จก่อน (กลับมาพร้อมพารามิเตอร์ receipt)
    await staffPage.waitForURL(/receipt=/);
    // เมื่อไม่มีสลิปค้าง ระบบเปิดแท็บค้นหานักเรียนให้แทน จึงต้องกลับมาดูแท็บสลิป
    await staffPage.goto("/staff?tab=slips");
    await expect(staffPage.getByText("ไม่มีสลิปค้างตรวจ")).toBeVisible();

    // 3) Applicant reloads order page -> sees PAID status and opens printable receipt
    await applicantPage.reload();
    await expect(applicantPage.getByText("ชำระแล้ว").first()).toBeVisible();

    const receiptLink = applicantPage.locator(`a[href="/o/${orderNo}/receipt"]`).first();
    await expect(receiptLink).toBeVisible();
    await receiptLink.click();
    await expect(applicantPage).toHaveURL(new RegExp(`/o/${orderNo}/receipt$`));
    await expect(applicantPage.getByText(/R\d{2}-\d{6}/)).toBeVisible();

    // 4) Admin opens /admin dashboard
    await staffPage.goto("/admin");
    await expect(staffPage).toHaveURL(/\/admin$/);
    await expect(staffPage.getByText("ภาพรวม").first()).toBeVisible();

    await applicantCtx.close();
    await staffCtx.close();
  });

  test("applicant can choose cash payment and cancel a pending order", async ({ page }) => {
    const applicant = await getSeededApplicant();
    await loginApplicantAndCreateOrder(page, applicant.applicant_code);

    // Choose cash payment
    await page.getByRole("button", { name: /จ่ายเงินสด/ }).click();
    await expect(page.getByText("ติดต่องานสหการ ที่โรงอาหาร")).toBeVisible();

    // Switch from cash to transfer, then cancel order -> redirected back to /shop
    await page.getByRole("button", { name: "เปลี่ยนเป็นโอนเงินแทน" }).click();
    await page.getByRole("button", { name: "ยกเลิกใบสั่งจองนี้" }).click();
    await expect(page).toHaveURL(/\/shop$/);
  });
});
