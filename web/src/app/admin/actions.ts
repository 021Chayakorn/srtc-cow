"use server";

import { guard } from "@/lib/safe-action";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireStaff, audit } from "@/lib/auth";
import { query, one, tx } from "@/lib/db";
import { clearTestActivity, rebuildTestDb, setMode, testDbStatus } from "@/lib/test-db";

const s = (f: FormData, k: string) => {
  const v = String(f.get(k) ?? "").trim();
  return v === "" ? null : v;
};
const n = (f: FormData, k: string) => {
  const v = s(f, k);
  return v === null ? null : Number(v);
};
const b = (f: FormData, k: string) => f.get(k) === "on" || f.get(k) === "true";

/* ------------------------------------------------------ ย้ายแผนกนักเรียน */
export const moveDepartmentAction = guard(async function moveDepartmentAction(form: FormData) {
  const me = await requireStaff(["ADMIN"]);
  const applicantId = Number(form.get("applicantId"));
  const toDept = Number(form.get("departmentId"));
  const reason = s(form, "reason");

  await tx(async (c) => {
    const { rows } = await c.query(
      `SELECT a.department_id, COALESCE(d.level_id, a.level_id) AS level_id
         FROM applicant a LEFT JOIN department d ON d.id = a.department_id
        WHERE a.id=$1 FOR UPDATE OF a`,
      [applicantId],
    );
    if (!rows.length) throw new Error("ไม่พบนักเรียน");
    const from = rows[0].department_id;
    if (from === toDept) return;
    const { rows: target } = await c.query(`SELECT level_id FROM department WHERE id=$1`, [toDept]);
    if (!target.length) throw new Error("ไม่พบแผนกปลายทาง");
    // ย้ายได้เฉพาะระดับเดียวกัน: ปวช.↔ปวช., ปวส.↔ปวส. (ข้ามระดับไม่ได้)
    if (rows[0].level_id != null && target[0].level_id !== rows[0].level_id)
      throw new Error("ย้ายแผนกได้เฉพาะระดับชั้นเดียวกันเท่านั้น (ปวช. ↔ ปวช., ปวส. ↔ ปวส.)");

    const { rows: open } = await c.query(
      `SELECT order_no FROM "order" WHERE applicant_id=$1 AND status IN ('DRAFT','PENDING_PAYMENT','SLIP_REVIEW')`,
      [applicantId],
    );
    if (open.length)
      throw new Error(`ยังมีใบสั่งจองค้างอยู่ (${open[0].order_no}) กรุณายกเลิกหรือดำเนินการให้จบก่อนย้ายแผนก`);

    await c.query(
      `UPDATE applicant a SET department_id=$2, level_id=d.level_id FROM department d
        WHERE a.id=$1 AND d.id=$2`,
      [applicantId, toDept],
    );
    await c.query(
      `INSERT INTO department_change_log (applicant_id, from_department_id, to_department_id, staff_id, reason)
       VALUES ($1,$2,$3,$4,$5)`,
      [applicantId, from, toDept, me.staffId, reason],
    );
  });
  await audit("APPLICANT_MOVE_DEPT", { staffId: me.staffId, entity: "applicant", entityId: applicantId });
  revalidatePath("/admin/applicants");
});

/* ------------------------------------------------------------ นักเรียน CRUD */
export const saveApplicantAction = guard(async function saveApplicantAction(form: FormData) {
  const me = await requireStaff(["ADMIN"]);
  const id = n(form, "id");
  const code = s(form, "applicant_code");
  const name = s(form, "full_name");
  const dept = n(form, "department_id");
  const phone = s(form, "phone");
  const active = b(form, "is_active");
  if (!code || !name) throw new Error("กรอกรหัสผู้สมัครและชื่อ-นามสกุล");

  if (id) {
    if (dept) {
      const cur = await one<{ same: boolean | null }>(
        `SELECT (COALESCE(d.level_id, a.level_id) IS NULL
                 OR COALESCE(d.level_id, a.level_id) = (SELECT level_id FROM department WHERE id=$2)) AS same
           FROM applicant a LEFT JOIN department d ON d.id = a.department_id WHERE a.id=$1`,
        [id, dept],
      );
      if (cur && cur.same === false)
        throw new Error("ย้ายแผนกได้เฉพาะระดับชั้นเดียวกันเท่านั้น (ปวช. ↔ ปวช., ปวส. ↔ ปวส.)");
    }
    await query(
      `UPDATE applicant a SET applicant_code=$2, full_name=$3, phone=$4, is_active=$5,
              department_id=$6, level_id=COALESCE((SELECT level_id FROM department WHERE id=$6), a.level_id)
        WHERE a.id=$1`,
      [id, code, name, phone, active, dept],
    );
  } else {
    await query(
      `INSERT INTO applicant (academic_year_id, applicant_code, full_name, phone, department_id, level_id, is_active)
       SELECT ay.id, $1, $2, $3, $4, (SELECT level_id FROM department WHERE id=$4), $5
         FROM academic_year ay WHERE ay.is_active`,
      [code, name, phone, dept, active],
    );
  }
  await audit(id ? "APPLICANT_UPDATE" : "APPLICANT_CREATE", { staffId: me.staffId, entity: "applicant", entityId: id ?? code });
  revalidatePath("/admin/applicants");
});

export const deleteApplicantAction = guard(async function deleteApplicantAction(form: FormData) {
  const me = await requireStaff(["ADMIN"]);
  const id = Number(form.get("id"));
  const hard = b(form, "hard");
  if (hard) {
    const used = await one(`SELECT 1 FROM "order" WHERE applicant_id=$1`, [id]);
    if (used) throw new Error("ลบถาวรไม่ได้ เพราะมีใบสั่งจองแล้ว (ให้ปิดใช้งานแทน)");
    await query(`DELETE FROM applicant WHERE id=$1`, [id]);
  } else {
    await query(`UPDATE applicant SET is_active=false WHERE id=$1`, [id]);
  }
  await audit("APPLICANT_DELETE", { staffId: me.staffId, entity: "applicant", entityId: id, data: { hard } });
  revalidatePath("/admin/applicants");
});

/* ------------------------------------------------------------- สินค้า CRUD */
export const saveProductAction = guard(async function saveProductAction(form: FormData) {
  const me = await requireStaff(["ADMIN"]);
  const id = n(form, "id");
  const args = [
    s(form, "sku"),
    s(form, "name_th"),
    s(form, "unit") ?? "ชิ้น",
    s(form, "size_kind") ?? "NONE",
    b(form, "size_required"),
    b(form, "is_active"),
  ];
  if (id) await query(`UPDATE product SET sku=$2, name_th=$3, unit=$4, size_kind=$5, size_required=$6, is_active=$7 WHERE id=$1`, [id, ...args]);
  else await query(`INSERT INTO product (sku,name_th,unit,size_kind,size_required,is_active) VALUES ($1,$2,$3,$4,$5,$6)`, args);
  await audit(id ? "PRODUCT_UPDATE" : "PRODUCT_CREATE", { staffId: me.staffId, entity: "product", entityId: id ?? "" });
  revalidatePath("/admin/products");
});

export const deleteProductAction = guard(async function deleteProductAction(form: FormData) {
  const me = await requireStaff(["ADMIN"]);
  const id = Number(form.get("id"));
  const used = await one(`SELECT 1 FROM order_item WHERE product_id=$1`, [id]);
  if (used) {
    await query(`UPDATE product SET is_active=false WHERE id=$1`, [id]);
  } else {
    await query(`DELETE FROM catalog_item WHERE product_id=$1`, [id]);
    await query(`DELETE FROM product WHERE id=$1`, [id]);
  }
  await audit("PRODUCT_DELETE", { staffId: me.staffId, entity: "product", entityId: id });
  revalidatePath("/admin/products");
});

export const saveSizeAction = guard(async function saveSizeAction(form: FormData) {
  const me = await requireStaff(["ADMIN"]);
  const productId = Number(form.get("product_id"));
  const label = s(form, "label");
  if (!label) return;
  await query(
    `INSERT INTO product_size (product_id,label,sort_order) VALUES ($1,$2,COALESCE((SELECT MAX(sort_order)+1 FROM product_size WHERE product_id=$1),1))
     ON CONFLICT (product_id,label) DO UPDATE SET is_active=true`,
    [productId, label],
  );
  await audit("SIZE_CREATE", { staffId: me.staffId, entity: "product", entityId: productId, data: { label } });
  revalidatePath("/admin/products");
});

export const deleteSizeAction = guard(async function deleteSizeAction(form: FormData) {
  await requireStaff(["ADMIN"]);
  await query(`DELETE FROM product_size WHERE id=$1`, [Number(form.get("id"))]);
  revalidatePath("/admin/products");
});

/* ------------------------------------------- ใบสั่งจองรายแผนก (catalog) CRUD */
export const saveCatalogItemAction = guard(async function saveCatalogItemAction(form: FormData) {
  const me = await requireStaff(["ADMIN"]);
  const id = n(form, "id");
  const catalogId = Number(form.get("catalog_id"));
  const productId = n(form, "product_id");
  const price = Number(form.get("unit_price"));
  const required = b(form, "is_required");
  const note = s(form, "note");
  const maxQty = n(form, "max_qty") ?? 10;

  if (id) {
    await query(`UPDATE catalog_item SET unit_price=$2, is_required=$3, note=$4, max_qty=$5 WHERE id=$1`, [
      id, price, required, note, maxQty,
    ]);
  } else {
    await query(
      `INSERT INTO catalog_item (catalog_id, product_id, unit_price, line_no, is_required, note, max_qty)
       VALUES ($1,$2,$3,COALESCE((SELECT MAX(line_no)+1 FROM catalog_item WHERE catalog_id=$1),1),$4,$5,$6)
       ON CONFLICT (catalog_id, product_id) DO UPDATE SET unit_price=EXCLUDED.unit_price, is_active=true`,
      [catalogId, productId, price, required, note, maxQty],
    );
  }
  await audit("CATALOG_ITEM_SAVE", { staffId: me.staffId, entity: "catalog", entityId: catalogId });
  revalidatePath(`/admin/catalogs/${catalogId}`);
});

/** สลับสถานะ "บังคับซื้อ" ของรายการเดียว — ปุ่มกดครั้งเดียวในหน้าใบสั่งจองรายแผนก */
export const toggleRequiredAction = guard(async function toggleRequiredAction(form: FormData) {
  const me = await requireStaff(["ADMIN"]);
  const id = Number(form.get("id"));
  const catalogId = Number(form.get("catalog_id"));
  const row = await one<{ is_required: boolean; name_th: string }>(
    `UPDATE catalog_item ci SET is_required = NOT ci.is_required
       FROM product p
      WHERE ci.id = $1 AND ci.catalog_id = $2 AND p.id = ci.product_id
      RETURNING ci.is_required, p.name_th`,
    [id, catalogId],
  );
  if (!row) throw new Error("ไม่พบรายการนี้ในใบสั่งจอง");
  await audit("CATALOG_ITEM_REQUIRED", {
    staffId: me.staffId, entity: "catalog_item", entityId: id,
    data: { is_required: row.is_required },
  });
  revalidatePath(`/admin/catalogs/${catalogId}`);
});

/** ตั้งบังคับซื้อทั้งใบ หรือยกเลิกบังคับทั้งใบในคลิกเดียว */
export const setAllRequiredAction = guard(async function setAllRequiredAction(form: FormData) {
  const me = await requireStaff(["ADMIN"]);
  const catalogId = Number(form.get("catalog_id"));
  const value = b(form, "value");
  await query(`UPDATE catalog_item SET is_required=$2 WHERE catalog_id=$1 AND is_active`, [catalogId, value]);
  await audit("CATALOG_REQUIRED_ALL", { staffId: me.staffId, entity: "catalog", entityId: catalogId, data: { value } });
  revalidatePath(`/admin/catalogs/${catalogId}`);
});

export const deleteCatalogItemAction = guard(async function deleteCatalogItemAction(form: FormData) {
  await requireStaff(["ADMIN"]);
  const id = Number(form.get("id"));
  const catalogId = Number(form.get("catalog_id"));
  const used = await one(`SELECT 1 FROM order_item WHERE catalog_item_id=$1`, [id]);
  if (used) await query(`UPDATE catalog_item SET is_active=false WHERE id=$1`, [id]);
  else await query(`DELETE FROM catalog_item WHERE id=$1`, [id]);
  revalidatePath(`/admin/catalogs/${catalogId}`);
});

/* ---------------------------------------------------------- จัดการออเดอร์ */
export const adminCancelOrderAction = guard(async function adminCancelOrderAction(form: FormData) {
  const me = await requireStaff(["ADMIN"]);
  const id = Number(form.get("orderId"));
  await query(
    `UPDATE "order" SET status='CANCELLED', cancelled_at=now(), cancel_reason=$2, updated_at=now() WHERE id=$1`,
    [id, s(form, "reason") ?? "แอดมินยกเลิก"],
  );
  await audit("ORDER_CANCEL_ADMIN", { staffId: me.staffId, entity: "order", entityId: id });
  revalidatePath("/admin/orders");
});

export const extendOrderAction = guard(async function extendOrderAction(form: FormData) {
  const me = await requireStaff(["ADMIN"]);
  const id = Number(form.get("orderId"));
  const days = Number(form.get("days") ?? 2);
  await query(
    `UPDATE "order" SET expires_at = GREATEST(COALESCE(expires_at, now()), now()) + ($2 || ' days')::interval,
            status = CASE WHEN status='CANCELLED' THEN 'PENDING_PAYMENT'::order_status ELSE status END,
            cancelled_at = NULL, updated_at = now()
      WHERE id=$1`,
    [id, days],
  );
  await audit("ORDER_EXTEND", { staffId: me.staffId, entity: "order", entityId: id, data: { days } });
  revalidatePath("/admin/orders");
});

export async function expireOrdersAction() {
  const me = await requireStaff(["ADMIN"]);
  const r = await one<{ expire_pending_orders: number }>(`SELECT expire_pending_orders()`);
  await audit("ORDERS_EXPIRE_RUN", { staffId: me.staffId, data: r });
  revalidatePath("/admin/orders");
}

/* --------------------------------------------------------- ผู้ใช้เจ้าหน้าที่ */
export const saveStaffAction = guard(async function saveStaffAction(form: FormData) {
  const me = await requireStaff(["ADMIN"]);
  const id = n(form, "id");
  const username = s(form, "username");
  const fullName = s(form, "full_name");
  const password = s(form, "password");
  const roles = form.getAll("roles").map(String);
  const active = b(form, "is_active");
  if (!username || !fullName) throw new Error("กรอกชื่อผู้ใช้และชื่อ-นามสกุล");

  const staffId = await tx(async (c) => {
    let sid = id;
    if (sid) {
      await c.query(`UPDATE staff_user SET username=$2, full_name=$3, is_active=$4 WHERE id=$1`, [sid, username, fullName, active]);
      if (password) await c.query(`UPDATE staff_user SET password_hash=crypt($2, gen_salt('bf')) WHERE id=$1`, [sid, password]);
    } else {
      if (!password) throw new Error("ผู้ใช้ใหม่ต้องกำหนดรหัสผ่าน");
      const { rows } = await c.query(
        `INSERT INTO staff_user (username, full_name, password_hash, is_active)
         VALUES ($1,$2,crypt($3, gen_salt('bf')),$4) RETURNING id`,
        [username, fullName, password, active],
      );
      sid = rows[0].id;
    }
    await c.query(`DELETE FROM staff_user_role WHERE staff_id=$1`, [sid]);
    for (const r of roles) await c.query(`INSERT INTO staff_user_role (staff_id, role) VALUES ($1,$2::staff_role)`, [sid, r]);
    return sid;
  });
  await audit(id ? "STAFF_UPDATE" : "STAFF_CREATE", { staffId: me.staffId, entity: "staff_user", entityId: staffId ?? "" });
  revalidatePath("/admin/users");
});

export const deleteStaffAction = guard(async function deleteStaffAction(form: FormData) {
  const me = await requireStaff(["ADMIN"]);
  const id = Number(form.get("id"));
  if (id === me.staffId) throw new Error("ลบบัญชีตัวเองไม่ได้");
  await query(`UPDATE staff_user SET is_active=false WHERE id=$1`, [id]);
  await audit("STAFF_DISABLE", { staffId: me.staffId, entity: "staff_user", entityId: id });
  revalidatePath("/admin/users");
});

/* ------------------------------------------------------------- ตั้งค่าระบบ */
export const saveSettingAction = guard(async function saveSettingAction(form: FormData) {
  const me = await requireStaff(["ADMIN"]);
  const key = String(form.get("key"));
  const value = String(form.get("value"));
  JSON.parse(value); // ตรวจรูปแบบก่อนบันทึก
  await query(
    `INSERT INTO app_setting (key,value,updated_at) VALUES ($1,$2::jsonb,now())
     ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value, updated_at=now()`,
    [key, value],
  );
  await audit("SETTING_SAVE", { staffId: me.staffId, entity: "app_setting", entityId: key });
  revalidatePath("/admin/settings");
});

/** พร้อมเพย์: เบอร์โทร / เลขประจำตัวประชาชน / เลขนิติบุคคล */
export const savePromptPayAction = guard(async function savePromptPayAction(form: FormData) {
  const me = await requireStaff(["ADMIN"]);
  const target = (s(form, "target") ?? "").replace(/\D/g, "");
  const type = s(form, "type") ?? "PHONE";
  const name = s(form, "name") ?? "";
  if (type === "PHONE" && target.length !== 10) throw new Error("เบอร์พร้อมเพย์ต้องมี 10 หลัก");
  if (type === "CITIZEN" && target.length !== 13) throw new Error("เลขประจำตัวประชาชนต้องมี 13 หลัก");
  if (!target) throw new Error("กรุณากรอกเลขพร้อมเพย์");

  await query(
    `INSERT INTO app_setting (key,value,updated_at) VALUES ('promptpay', $1::jsonb, now())
     ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value, updated_at=now()`,
    [JSON.stringify({ type, target, name })],
  );
  await audit("SETTING_PROMPTPAY", { staffId: me.staffId, entity: "app_setting", entityId: "promptpay" });
  revalidatePath("/admin/settings");
});

/** ไฟล์สลิป: ขนาดสูงสุดและชนิดไฟล์ที่รับ */
export const saveSlipSettingAction = guard(async function saveSlipSettingAction(form: FormData) {
  const me = await requireStaff(["ADMIN"]);
  const maxSize = Math.min(Math.max(n(form, "max_size_mb") ?? 5, 1), 20);
  const accept = form.getAll("accept").map(String).filter((t) => ["image/jpeg", "image/png", "image/webp"].includes(t));
  if (!accept.length) throw new Error("ต้องเลือกชนิดไฟล์อย่างน้อย 1 แบบ");
  await query(
    `INSERT INTO app_setting (key,value,updated_at) VALUES ('slip', $1::jsonb, now())
     ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value, updated_at=now()`,
    [JSON.stringify({ max_size_mb: maxSize, accept })],
  );
  await audit("SETTING_SLIP", { staffId: me.staffId, entity: "app_setting", entityId: "slip" });
  revalidatePath("/admin/settings");
});

/** แจ้งเตือนก่อนหมดเวลาชำระ */
export const saveNotifySettingAction = guard(async function saveNotifySettingAction(form: FormData) {
  const me = await requireStaff(["ADMIN"]);
  const hours = Math.min(Math.max(n(form, "before_expire_hours") ?? 6, 1), 72);
  const channel = s(form, "channel") ?? "SMS";
  await query(
    `INSERT INTO app_setting (key,value,updated_at) VALUES ('notify', $1::jsonb, now())
     ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value, updated_at=now()`,
    [JSON.stringify({ before_expire_minutes: hours * 60, channel })],
  );
  await audit("SETTING_NOTIFY", { staffId: me.staffId, entity: "app_setting", entityId: "notify" });
  revalidatePath("/admin/settings");
});

/** ความปลอดภัยการเข้าสู่ระบบ */
export const saveLoginSettingAction = guard(async function saveLoginSettingAction(form: FormData) {
  const me = await requireStaff(["ADMIN"]);
  const maxFail = Math.min(Math.max(n(form, "max_fail") ?? 5, 3), 20);
  const lock = Math.min(Math.max(n(form, "lock_minutes") ?? 15, 1), 240);
  await query(
    `INSERT INTO app_setting (key,value,updated_at) VALUES ('login', $1::jsonb, now())
     ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value, updated_at=now()`,
    [JSON.stringify({ max_fail: maxFail, lock_minutes: lock })],
  );
  await audit("SETTING_LOGIN", { staffId: me.staffId, entity: "app_setting", entityId: "login" });
  revalidatePath("/admin/settings");
});

export const saveOrderingSettingAction = guard(async function saveOrderingSettingAction(form: FormData) {
  const me = await requireStaff(["ADMIN"]);
  const enabled = b(form, "enabled");
  await query(
    `INSERT INTO app_setting (key,value,updated_at) VALUES ('ordering', $1::jsonb, now())
     ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value, updated_at=now()`,
    [JSON.stringify({ enabled })],
  );
  await audit("SETTING_ORDERING", {
    staffId: me.staffId,
    entity: "app_setting",
    entityId: "ordering",
    data: { enabled },
  });
  revalidatePath("/admin/settings");
  revalidatePath("/shop");
});

/** เปิด/ปิดการชำระด้วยการโอน (ปิดแล้วเหลือจ่ายเงินสดอย่างเดียว) */
export const saveTransferAction = guard(async function saveTransferAction(form: FormData) {
  const me = await requireStaff(["ADMIN"]);
  const enabled = b(form, "enabled");
  await query(
    `INSERT INTO app_setting (key,value,updated_at) VALUES ('transfer', $1::jsonb, now())
     ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value, updated_at=now()`,
    [JSON.stringify({ enabled })],
  );
  await audit("SETTING_TRANSFER", { staffId: me.staffId, entity: "app_setting", entityId: "transfer", data: { enabled } });
  revalidatePath("/admin/settings");
  revalidatePath("/", "layout");
});

/** เปิด/ปิดช่องค้นหาชื่อตัวเองในหน้าแรกของนักเรียน */
export const saveNameSearchAction = guard(async function saveNameSearchAction(form: FormData) {
  const me = await requireStaff(["ADMIN"]);
  const enabled = b(form, "enabled");
  await query(
    `INSERT INTO app_setting (key,value,updated_at) VALUES ('name_search', $1::jsonb, now())
     ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value, updated_at=now()`,
    [JSON.stringify({ enabled })],
  );
  await audit("SETTING_NAME_SEARCH", { staffId: me.staffId, entity: "app_setting", entityId: "name_search", data: { enabled } });
  revalidatePath("/admin/settings");
  revalidatePath("/");
});

/* ---------------------------------------------------- โหมดใช้งานจริง / ทดสอบ */

/** สลับโหมด — โหมดทดสอบจะสลับไปใช้ฐานข้อมูลคนละตัว ข้อมูลจริงไม่ถูกแตะ */
export const setModeAction = guard(async function setModeAction(form: FormData) {
  const me = await requireStaff(["ADMIN"]);
  const test = String(form.get("mode")) === "test";

  if (test) {
    const st = await testDbStatus();
    if (!st.exists)
      throw new Error("ยังไม่มีฐานข้อมูลทดสอบ กรุณากดปุ่ม “สร้างฐานข้อมูลทดสอบ” ก่อน");
  }
  await setMode(test);
  await audit("MODE_SWITCH", { staffId: me.staffId, entity: "app_setting", entityId: "mode", data: { test } });
  revalidatePath("/", "layout");
});

/** สร้าง/รีเซ็ตฐานข้อมูลทดสอบจากข้อมูลจริง (อ่านของจริงอย่างเดียว) */
export const rebuildTestDbAction = guard(async function rebuildTestDbAction() {
  const me = await requireStaff(["ADMIN"]);
  const name = await rebuildTestDb();
  await audit("TEST_DB_REBUILD", { staffId: me.staffId, entity: "database", entityId: name });
  revalidatePath("/admin/settings");
});

/** ล้างรายการที่ทดลองทำไว้ (อยู่ในฐานข้อมูลทดสอบเท่านั้น) */
export const clearTestDataAction = guard(async function clearTestDataAction() {
  const me = await requireStaff(["ADMIN"]);
  await clearTestActivity();
  await audit("TEST_DB_CLEAR", { staffId: me.staffId, entity: "database", entityId: "test" });
  revalidatePath("/admin/settings");
  revalidatePath("/", "layout");
});

export const saveYearAction = guard(async function saveYearAction(form: FormData) {
  const me = await requireStaff(["ADMIN"]);
  const id = Number(form.get("id"));
  await query(
    `UPDATE academic_year SET label=$2, hold_minutes=$3, pickup_date=$4,
            order_open_at=$5::timestamptz, order_close_at=$6::timestamptz
      WHERE id=$1`,
    [id, s(form, "label"), n(form, "hold_minutes") ?? 2880, s(form, "pickup_date"), s(form, "order_open_at"), s(form, "order_close_at")],
  );
  await audit("YEAR_UPDATE", { staffId: me.staffId, entity: "academic_year", entityId: id });
  revalidatePath("/admin/settings");
});

export const goAction = guard(async function goAction(form: FormData) {
  await requireStaff();
  const raw = String(form.get("href") ?? "/admin").trim();
  const safeHref = raw.startsWith("/") && !raw.startsWith("//") ? raw : "/admin";
  redirect(safeHref);
});
