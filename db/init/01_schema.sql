-- =====================================================================
-- ระบบสั่งจองเครื่องแบบและอุปกรณ์การเรียน (กิจกรรมส่งเสริมสหการ)
-- วิทยาลัยเทคนิคสุราษฎร์ธานี
-- PostgreSQL 16+
-- =====================================================================
SET client_encoding = 'UTF8';

CREATE EXTENSION IF NOT EXISTS "pgcrypto";   -- gen_random_uuid(), crypt()
CREATE EXTENSION IF NOT EXISTS "citext";     -- ค้นหาแบบไม่สนตัวพิมพ์

CREATE SCHEMA IF NOT EXISTS srtc;
SET search_path = srtc, public;

-- ---------------------------------------------------------------------
-- 0) ENUM
-- ---------------------------------------------------------------------
CREATE TYPE order_status AS ENUM (
  'DRAFT',            -- กำลังเลือกของ ยังไม่ยืนยัน
  'PENDING_PAYMENT',  -- รอชำระ (มีกำหนดหมดเวลา)
  'SLIP_REVIEW',      -- รอตรวจสลิป
  'PAID',             -- ชำระแล้ว
  'PICKED_UP',        -- รับของแล้ว
  'CANCELLED'         -- ยกเลิก (หมดเวลา/ยกเลิกเอง/เจ้าหน้าที่ยกเลิก)
);

CREATE TYPE payment_method  AS ENUM ('TRANSFER', 'CASH');
CREATE TYPE payment_status  AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'VOID');
CREATE TYPE size_kind       AS ENUM ('NONE', 'LETTER', 'NUMBER', 'FREE_TEXT');
CREATE TYPE staff_role      AS ENUM ('ADMIN', 'TEACHER', 'FINANCE', 'ISSUER');
CREATE TYPE actor_type      AS ENUM ('APPLICANT', 'STAFF', 'SYSTEM');
CREATE TYPE cash_session_status AS ENUM ('OPEN', 'CLOSED');
CREATE TYPE notify_channel  AS ENUM ('SMS', 'EMAIL', 'LINE', 'INAPP');
CREATE TYPE notify_status   AS ENUM ('QUEUED', 'SENT', 'FAILED');

-- ---------------------------------------------------------------------
-- 1) ข้อมูลหลัก (master data)
-- ---------------------------------------------------------------------

-- ปีการศึกษา + ช่วงเวลาเปิดสั่งจอง + วันนัดรับ
CREATE TABLE academic_year (
  id              smallserial PRIMARY KEY,
  year_be         smallint    NOT NULL UNIQUE,          -- พ.ศ. เช่น 2570
  label           text        NOT NULL,
  order_open_at   timestamptz,
  order_close_at  timestamptz,
  hold_minutes    integer     NOT NULL DEFAULT 2880     -- อายุออเดอร์รอชำระ (นาที) ค่าเริ่ม 48 ชม.
                  CHECK (hold_minutes BETWEEN 30 AND 43200),
  pickup_date     date,                                 -- วันนัดรับของ
  is_active       boolean     NOT NULL DEFAULT false,
  created_at      timestamptz NOT NULL DEFAULT now()
);
-- เปิดใช้งานได้ปีละ 1 ปีการศึกษาเท่านั้น
CREATE UNIQUE INDEX academic_year_one_active ON academic_year (is_active) WHERE is_active;

-- ระดับการศึกษา: ปวช. / ปวส. / ป.ตรี  (เลขหลักแรกของรหัสผู้สมัคร)
CREATE TABLE education_level (
  id           smallserial PRIMARY KEY,
  code         text  NOT NULL UNIQUE,      -- PWC / PWS / BTECH
  name_th      text  NOT NULL,
  code_digit   char(1) NOT NULL UNIQUE,    -- '2' / '3' / '7'
  sort_order   smallint NOT NULL DEFAULT 0
);

-- สาขาวิชา (4-5 หลักแรกของรหัสผู้สมัคร เช่น 20101 = ปวช. ช่างยนต์)
CREATE TABLE department (
  id           serial PRIMARY KEY,
  code         varchar(5) NOT NULL UNIQUE,  -- prefix ของรหัสผู้สมัคร
  name_th      text  NOT NULL,
  short_name   text,                        -- ชย. ชฟ. ชก. ...
  level_id     smallint NOT NULL REFERENCES education_level(id),
  is_active    boolean NOT NULL DEFAULT true
);
CREATE INDEX department_level_idx ON department(level_id);

-- ---------------------------------------------------------------------
-- 2) สินค้า / ใบสั่งจองแต่ละกลุ่มสาขา
-- ---------------------------------------------------------------------

-- สินค้า (นิยามกลาง ใช้ซ้ำได้ทุกกลุ่ม/ทุกปี)
CREATE TABLE product (
  id           serial PRIMARY KEY,
  sku          text UNIQUE,
  name_th      text NOT NULL,
  description  text,
  unit         text NOT NULL DEFAULT 'ชิ้น',
  size_kind    size_kind NOT NULL DEFAULT 'NONE',  -- ต้องระบุไซซ์หรือไม่
  size_required boolean NOT NULL DEFAULT false,
  image_url    text,
  is_active    boolean NOT NULL DEFAULT true,
  created_at   timestamptz NOT NULL DEFAULT now()
);

-- ตัวเลือกไซซ์/เบอร์ของสินค้า (S M L XL 2XL / เบอร์รองเท้า 38-45)
CREATE TABLE product_size (
  id            serial PRIMARY KEY,
  product_id    integer NOT NULL REFERENCES product(id) ON DELETE CASCADE,
  label         text    NOT NULL,                 -- 'S', '2XL', '41'
  price_delta   numeric(10,2) NOT NULL DEFAULT 0, -- ไซซ์ใหญ่บวกเพิ่ม
  sort_order    smallint NOT NULL DEFAULT 0,
  is_active     boolean NOT NULL DEFAULT true,
  UNIQUE (product_id, label)
);

-- ใบสั่งจอง 1 ใบ = 1 กลุ่มสาขา ต่อ 1 ปีการศึกษา (ตรงกับ 1 sheet ของไฟล์ Excel)
CREATE TABLE catalog (
  id                serial PRIMARY KEY,
  academic_year_id  smallint NOT NULL REFERENCES academic_year(id) ON DELETE CASCADE,
  code              text NOT NULL,         -- PWC-MECH-ELEC ฯลฯ
  name_th           text NOT NULL,
  note              text,
  is_active         boolean NOT NULL DEFAULT true,
  UNIQUE (academic_year_id, code)
);

-- สาขาวิชาใดใช้ใบสั่งจองใบไหน (ในปีนั้น ๆ 1 สาขาอยู่ได้ 1 ใบ)
CREATE TABLE catalog_department (
  catalog_id     integer NOT NULL REFERENCES catalog(id) ON DELETE CASCADE,
  department_id  integer NOT NULL REFERENCES department(id) ON DELETE CASCADE,
  PRIMARY KEY (catalog_id, department_id)
);
-- (กันสาขาซ้ำข้ามใบในปีเดียวกัน ดู trigger catalog_department_unique ด้านล่าง)

-- รายการสินค้าในใบสั่งจอง + ราคาของกลุ่มนั้น (รองเท้าก่อสร้าง 850 / กลุ่มอื่น 580)
CREATE TABLE catalog_item (
  id            serial PRIMARY KEY,
  catalog_id    integer NOT NULL REFERENCES catalog(id) ON DELETE CASCADE,
  product_id    integer NOT NULL REFERENCES product(id),
  unit_price    numeric(10,2) NOT NULL CHECK (unit_price >= 0),
  line_no       smallint NOT NULL,          -- ลำดับ "ที่" ในใบสั่งจอง
  is_required   boolean NOT NULL DEFAULT false,  -- * สั่งจองทุกคน (ชุดพละ)
  max_qty       smallint NOT NULL DEFAULT 10 CHECK (max_qty > 0),
  note          text,
  is_active     boolean NOT NULL DEFAULT true,
  UNIQUE (catalog_id, product_id),
  UNIQUE (catalog_id, line_no) DEFERRABLE INITIALLY DEFERRED
);

-- ---------------------------------------------------------------------
-- 3) ผู้มีสิทธิ์ (นำเข้าจาก Excel) และการเข้าสู่ระบบ
-- ---------------------------------------------------------------------
CREATE TABLE applicant (
  id                bigserial PRIMARY KEY,
  academic_year_id  smallint NOT NULL REFERENCES academic_year(id),
  applicant_code    varchar(20) NOT NULL,       -- รหัสผู้สมัคร 11 หลัก
  full_name         text NOT NULL,
  department_id     integer REFERENCES department(id),
  level_id          smallint REFERENCES education_level(id),
  round_name        text,                        -- รอบโควตา / รอบปกติ
  phone             varchar(20),                 -- เบอร์โทรที่ผูกครั้งแรก = รหัสผ่าน
  phone_bound_at    timestamptz,
  note              text,
  is_active         boolean NOT NULL DEFAULT true,
  imported_at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (academic_year_id, applicant_code)
);
CREATE INDEX applicant_code_idx  ON applicant (applicant_code);
CREATE INDEX applicant_dept_idx  ON applicant (department_id);
CREATE INDEX applicant_name_trgm ON applicant (full_name);

-- รอบการนำเข้า Excel (เก็บไว้ตรวจย้อนหลัง)
CREATE TABLE applicant_import (
  id                bigserial PRIMARY KEY,
  academic_year_id  smallint NOT NULL REFERENCES academic_year(id),
  file_name         text NOT NULL,
  sheet_name        text,
  row_total         integer NOT NULL DEFAULT 0,
  row_inserted      integer NOT NULL DEFAULT 0,
  row_updated       integer NOT NULL DEFAULT 0,
  row_error         integer NOT NULL DEFAULT 0,
  error_detail      jsonb,
  imported_by       integer,
  imported_at       timestamptz NOT NULL DEFAULT now()
);

-- ประวัติการย้ายแผนกของนักเรียน (แอดมินเท่านั้น)
CREATE TABLE department_change_log (
  id            bigserial PRIMARY KEY,
  applicant_id  bigint NOT NULL REFERENCES applicant(id) ON DELETE CASCADE,
  from_department_id integer REFERENCES department(id),
  to_department_id   integer REFERENCES department(id),
  staff_id      integer,
  reason        text,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX department_change_log_applicant_idx ON department_change_log (applicant_id, created_at DESC);
-- (FK staff_id เพิ่มหลังสร้างตาราง staff_user)

-- เจ้าหน้าที่ (การเงิน / จ่ายของ / แอดมิน)
CREATE TABLE staff_user (
  id            serial PRIMARY KEY,
  username      citext NOT NULL UNIQUE,
  password_hash text   NOT NULL,
  full_name     text   NOT NULL,
  phone         varchar(20),
  is_active     boolean NOT NULL DEFAULT true,
  created_at    timestamptz NOT NULL DEFAULT now(),
  last_login_at timestamptz
);

CREATE TABLE staff_user_role (
  staff_id  integer NOT NULL REFERENCES staff_user(id) ON DELETE CASCADE,
  role      staff_role NOT NULL,
  PRIMARY KEY (staff_id, role)
);

-- เซสชันเข้าสู่ระบบ (ทั้งผู้สมัครและเจ้าหน้าที่)
CREATE TABLE auth_session (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor        actor_type NOT NULL,
  applicant_id bigint  REFERENCES applicant(id)  ON DELETE CASCADE,
  staff_id     integer REFERENCES staff_user(id) ON DELETE CASCADE,
  token_hash   text NOT NULL UNIQUE,
  ip           inet,
  user_agent   text,
  created_at   timestamptz NOT NULL DEFAULT now(),
  expires_at   timestamptz NOT NULL,
  revoked_at   timestamptz,
  CHECK ( (applicant_id IS NOT NULL)::int + (staff_id IS NOT NULL)::int = 1 )
);
CREATE INDEX auth_session_expire_idx ON auth_session (expires_at) WHERE revoked_at IS NULL;

-- กันเดาเบอร์โทร: นับครั้งที่ล็อกอินผิด
CREATE TABLE login_attempt (
  id             bigserial PRIMARY KEY,
  applicant_code varchar(20),
  username       citext,
  ip             inet,
  success        boolean NOT NULL,
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX login_attempt_code_idx ON login_attempt (applicant_code, created_at DESC);

-- ---------------------------------------------------------------------
-- 4) ไฟล์แนบ (สลิป / ใบเสร็จ PDF)
-- ---------------------------------------------------------------------
CREATE TABLE upload_file (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  storage_key   text NOT NULL UNIQUE,     -- path ใน volume หรือ object storage
  original_name text,
  mime_type     text NOT NULL,
  size_bytes    integer NOT NULL CHECK (size_bytes > 0),
  sha256        char(64),                 -- ตรวจสลิปซ้ำ
  uploaded_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX upload_file_sha_idx ON upload_file (sha256);

-- ---------------------------------------------------------------------
-- 5) ออเดอร์
-- ---------------------------------------------------------------------
CREATE TABLE "order" (
  id                bigserial PRIMARY KEY,
  order_no          text NOT NULL UNIQUE,        -- 70-000123
  academic_year_id  smallint NOT NULL REFERENCES academic_year(id),
  applicant_id      bigint   NOT NULL REFERENCES applicant(id),
  catalog_id        integer  NOT NULL REFERENCES catalog(id),
  status            order_status NOT NULL DEFAULT 'PENDING_PAYMENT',
  total_amount      numeric(12,2) NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
  contact_phone     varchar(20),
  payment_choice    payment_method,              -- วิธีชำระที่ผู้สั่งเลือก
  pickup_token      uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE,  -- payload ของ QR
  expires_at        timestamptz,                 -- หมดเวลาชำระ
  created_at        timestamptz NOT NULL DEFAULT now(),
  paid_at           timestamptz,
  picked_up_at      timestamptz,
  cancelled_at      timestamptz,
  cancel_reason     text,
  updated_at        timestamptz NOT NULL DEFAULT now()
);
-- 1 คน มีบิลที่ยังไม่ได้ชำระได้ทีละ 1 ใบต่อปีการศึกษา (สั่งเพิ่มหลังชำระ = เปิดบิลใหม่)
CREATE UNIQUE INDEX order_one_active_per_applicant
  ON "order" (applicant_id, academic_year_id)
  WHERE status IN ('DRAFT','PENDING_PAYMENT','SLIP_REVIEW');
CREATE INDEX order_status_idx  ON "order" (status, created_at DESC);
CREATE INDEX order_expire_idx  ON "order" (expires_at) WHERE status = 'PENDING_PAYMENT';

-- รายการในออเดอร์ (snapshot ชื่อ/ราคา กันข้อมูลเพี้ยนเมื่อแอดมินแก้ราคาภายหลัง)
CREATE TABLE order_item (
  id              bigserial PRIMARY KEY,
  order_id        bigint NOT NULL REFERENCES "order"(id) ON DELETE CASCADE,
  catalog_item_id integer REFERENCES catalog_item(id),
  product_id      integer REFERENCES product(id),
  product_name    text NOT NULL,
  size_label      text,
  qty             smallint NOT NULL CHECK (qty > 0),
  unit_price      numeric(10,2) NOT NULL CHECK (unit_price >= 0),
  line_total      numeric(12,2) GENERATED ALWAYS AS (qty * unit_price) STORED,
  issued_qty      smallint NOT NULL DEFAULT 0 CHECK (issued_qty >= 0), -- จ่ายของแล้วกี่ชิ้น
  UNIQUE (order_id, catalog_item_id, size_label)
);
CREATE INDEX order_item_order_idx ON order_item (order_id);

-- ประวัติการเปลี่ยนสถานะ (ตรวจย้อนหลังได้ทุกก้าวตาม state diagram)
CREATE TABLE order_status_history (
  id           bigserial PRIMARY KEY,
  order_id     bigint NOT NULL REFERENCES "order"(id) ON DELETE CASCADE,
  from_status  order_status,
  to_status    order_status NOT NULL,
  actor        actor_type NOT NULL DEFAULT 'SYSTEM',
  staff_id     integer REFERENCES staff_user(id),
  reason       text,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX order_status_history_order_idx ON order_status_history (order_id, created_at);

-- ---------------------------------------------------------------------
-- 6) การชำระเงิน
-- ---------------------------------------------------------------------

-- รอบเปิด-ปิดยอดเงินสดรายวันของเจ้าหน้าที่การเงิน
CREATE TABLE cash_session (
  id             bigserial PRIMARY KEY,
  staff_id       integer NOT NULL REFERENCES staff_user(id),
  business_date  date NOT NULL DEFAULT CURRENT_DATE,
  status         cash_session_status NOT NULL DEFAULT 'OPEN',
  opened_at      timestamptz NOT NULL DEFAULT now(),
  closed_at      timestamptz,
  expected_total numeric(12,2) NOT NULL DEFAULT 0,  -- ยอดที่ระบบบันทึก
  counted_total  numeric(12,2),                     -- ยอดที่นับจริง
  diff_amount    numeric(12,2) GENERATED ALWAYS AS (counted_total - expected_total) STORED,
  note           text
);
CREATE UNIQUE INDEX cash_session_one_open
  ON cash_session (staff_id) WHERE status = 'OPEN';

CREATE TABLE payment (
  id               bigserial PRIMARY KEY,
  order_id         bigint NOT NULL REFERENCES "order"(id) ON DELETE CASCADE,
  method           payment_method NOT NULL,
  status           payment_status NOT NULL DEFAULT 'PENDING',
  amount           numeric(12,2) NOT NULL CHECK (amount > 0),
  -- กรณีโอน
  slip_file_id     uuid REFERENCES upload_file(id),
  slip_ref_no      text,                       -- เลขอ้างอิงบนสลิป
  transferred_at   timestamptz,                -- วันเวลาบนสลิป
  reviewed_by      integer REFERENCES staff_user(id),
  reviewed_at      timestamptz,
  reject_reason    text,
  -- กรณีเงินสด
  cash_session_id  bigint REFERENCES cash_session(id),
  cash_received    numeric(12,2),                -- เงินที่รับมาจากผู้ชำระ
  cash_change      numeric(12,2) GENERATED ALWAYS AS (GREATEST(COALESCE(cash_received,0) - amount, 0)) STORED,
  received_by      integer REFERENCES staff_user(id),
  received_at      timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now(),
  CHECK (cash_received IS NULL OR cash_received >= amount),
  CHECK (method <> 'TRANSFER' OR status <> 'APPROVED' OR slip_file_id IS NOT NULL),
  CHECK (method <> 'CASH'     OR status <> 'APPROVED' OR cash_session_id IS NOT NULL)
);
-- 1 ออเดอร์ มีการชำระที่อนุมัติแล้วได้ครั้งเดียว
CREATE UNIQUE INDEX payment_one_approved ON payment (order_id) WHERE status = 'APPROVED';
CREATE INDEX payment_review_queue ON payment (status, created_at) WHERE status = 'PENDING';

-- ใบเสร็จ
CREATE TABLE receipt (
  id            bigserial PRIMARY KEY,
  order_id      bigint NOT NULL UNIQUE REFERENCES "order"(id) ON DELETE CASCADE,
  payment_id    bigint NOT NULL REFERENCES payment(id),
  receipt_no    text NOT NULL UNIQUE,         -- R70-000123
  amount        numeric(12,2) NOT NULL,
  issued_by     integer REFERENCES staff_user(id),
  issued_at     timestamptz NOT NULL DEFAULT now(),
  pdf_file_id   uuid REFERENCES upload_file(id),
  void_at       timestamptz,
  void_reason   text
);

-- เลขที่รันของเอกสาร (order_no / receipt_no) ต่อปีการศึกษา
CREATE TABLE doc_counter (
  academic_year_id smallint NOT NULL REFERENCES academic_year(id) ON DELETE CASCADE,
  doc_type         text     NOT NULL,         -- 'ORDER' | 'RECEIPT'
  last_number      integer  NOT NULL DEFAULT 0,
  PRIMARY KEY (academic_year_id, doc_type)
);

-- ---------------------------------------------------------------------
-- 7) การรับของ
-- ---------------------------------------------------------------------
CREATE TABLE pickup (
  id          bigserial PRIMARY KEY,
  order_id    bigint NOT NULL REFERENCES "order"(id) ON DELETE CASCADE,
  staff_id    integer REFERENCES staff_user(id),
  scanned_at  timestamptz NOT NULL DEFAULT now(),
  is_partial  boolean NOT NULL DEFAULT false,   -- จ่ายของไม่ครบ (ของขาด)
  note        text
);
CREATE INDEX pickup_order_idx ON pickup (order_id);

CREATE TABLE pickup_item (
  id            bigserial PRIMARY KEY,
  pickup_id     bigint NOT NULL REFERENCES pickup(id) ON DELETE CASCADE,
  order_item_id bigint NOT NULL REFERENCES order_item(id),
  qty           smallint NOT NULL CHECK (qty > 0)
);

-- ---------------------------------------------------------------------
-- 8) แจ้งเตือน / บันทึกการใช้งาน / ค่าตั้งค่าระบบ
-- ---------------------------------------------------------------------
CREATE TABLE notification (
  id          bigserial PRIMARY KEY,
  order_id    bigint REFERENCES "order"(id) ON DELETE CASCADE,
  channel     notify_channel NOT NULL DEFAULT 'SMS',
  template    text NOT NULL,                -- 'BEFORE_EXPIRE' | 'PAID' | 'PICKUP_DAY'
  target      text NOT NULL,
  payload     jsonb,
  status      notify_status NOT NULL DEFAULT 'QUEUED',
  scheduled_at timestamptz NOT NULL DEFAULT now(),
  sent_at     timestamptz,
  error       text
);
CREATE INDEX notification_queue_idx ON notification (status, scheduled_at);

CREATE TABLE audit_log (
  id          bigserial PRIMARY KEY,
  actor       actor_type NOT NULL,
  staff_id    integer REFERENCES staff_user(id),
  applicant_id bigint  REFERENCES applicant(id),
  action      text NOT NULL,
  entity      text,
  entity_id   text,
  data        jsonb,
  ip          inet,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_log_entity_idx ON audit_log (entity, entity_id, created_at DESC);

CREATE TABLE app_setting (
  key        text PRIMARY KEY,
  value      jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------
-- 9) ฟังก์ชัน / ทริกเกอร์
-- ---------------------------------------------------------------------

-- 1 สาขาวิชา ผูกได้ 1 ใบสั่งจองต่อปีการศึกษา
CREATE OR REPLACE FUNCTION trg_catalog_department_unique() RETURNS trigger AS $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM catalog_department cd
    JOIN catalog c  ON c.id = cd.catalog_id
    JOIN catalog c2 ON c2.id = NEW.catalog_id
    WHERE cd.department_id = NEW.department_id
      AND cd.catalog_id <> NEW.catalog_id
      AND c.academic_year_id = c2.academic_year_id
  ) THEN
    RAISE EXCEPTION 'สาขาวิชา % ถูกผูกกับใบสั่งจองอื่นในปีการศึกษาเดียวกันแล้ว', NEW.department_id;
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;

CREATE TRIGGER catalog_department_unique
  BEFORE INSERT OR UPDATE ON catalog_department
  FOR EACH ROW EXECUTE FUNCTION trg_catalog_department_unique();

-- คำนวณยอดรวมออเดอร์ใหม่ทุกครั้งที่รายการเปลี่ยน
CREATE OR REPLACE FUNCTION trg_recalc_order_total() RETURNS trigger AS $$
DECLARE v_order bigint := COALESCE(NEW.order_id, OLD.order_id);
BEGIN
  UPDATE "order" o
     SET total_amount = COALESCE((SELECT SUM(line_total) FROM order_item WHERE order_id = v_order), 0),
         updated_at   = now()
   WHERE o.id = v_order;
  RETURN NULL;
END $$ LANGUAGE plpgsql;

CREATE TRIGGER order_item_recalc
  AFTER INSERT OR UPDATE OR DELETE ON order_item
  FOR EACH ROW EXECUTE FUNCTION trg_recalc_order_total();

-- บันทึกประวัติสถานะอัตโนมัติ
CREATE OR REPLACE FUNCTION trg_order_status_history() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO order_status_history(order_id, from_status, to_status, actor)
    VALUES (NEW.id, NULL, NEW.status, 'APPLICANT');
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO order_status_history(order_id, from_status, to_status, actor)
    VALUES (NEW.id, OLD.status, NEW.status, 'SYSTEM');
  END IF;
  RETURN NULL;
END $$ LANGUAGE plpgsql;

CREATE TRIGGER order_status_history_trg
  AFTER INSERT OR UPDATE OF status ON "order"
  FOR EACH ROW EXECUTE FUNCTION trg_order_status_history();

-- ออกเลขที่เอกสารแบบกันชน
CREATE OR REPLACE FUNCTION next_doc_no(p_year_id smallint, p_type text)
RETURNS text AS $$
DECLARE v_no integer; v_be smallint;
BEGIN
  INSERT INTO doc_counter(academic_year_id, doc_type, last_number)
  VALUES (p_year_id, p_type, 1)
  ON CONFLICT (academic_year_id, doc_type)
  DO UPDATE SET last_number = doc_counter.last_number + 1
  RETURNING last_number INTO v_no;

  SELECT year_be INTO v_be FROM academic_year WHERE id = p_year_id;
  RETURN CASE WHEN p_type = 'RECEIPT' THEN 'R' ELSE '' END
         || right(v_be::text, 2) || '-' || lpad(v_no::text, 6, '0');
END $$ LANGUAGE plpgsql;

-- ยกเลิกออเดอร์ที่เลยกำหนดชำระ (เรียกโดย cron/worker)
CREATE OR REPLACE FUNCTION expire_pending_orders() RETURNS integer AS $$
DECLARE v_count integer;
BEGIN
  WITH x AS (
    UPDATE "order"
       SET status = 'CANCELLED',
           cancelled_at = now(),
           cancel_reason = 'ระบบยกเลิกอัตโนมัติ: เลยกำหนดชำระ',
           updated_at = now()
     WHERE status = 'PENDING_PAYMENT'
       AND expires_at IS NOT NULL
       AND expires_at < now()
    RETURNING 1
  ) SELECT count(*) INTO v_count FROM x;
  RETURN v_count;
END $$ LANGUAGE plpgsql;

-- ---------------------------------------------------------------------
-- 10) วิว สำหรับรายงาน
-- ---------------------------------------------------------------------

-- สรุปออเดอร์ 1 บรรทัดต่อใบ
CREATE VIEW v_order_summary AS
SELECT o.id, o.order_no, o.status, o.total_amount, o.created_at, o.expires_at,
       a.applicant_code, a.full_name, a.phone,
       d.code AS dept_code, d.name_th AS dept_name,
       l.name_th AS level_name,
       c.name_th AS catalog_name,
       p.method AS paid_method, p.status AS payment_status,
       r.receipt_no, ay.pickup_date
FROM "order" o
JOIN applicant a        ON a.id = o.applicant_id
LEFT JOIN department d  ON d.id = a.department_id
LEFT JOIN education_level l ON l.id = a.level_id
JOIN catalog c          ON c.id = o.catalog_id
JOIN academic_year ay   ON ay.id = o.academic_year_id
LEFT JOIN payment p     ON p.order_id = o.id AND p.status = 'APPROVED'
LEFT JOIN receipt r     ON r.order_id = o.id;

-- รายงานยอดสั่งแยกสินค้า/ไซซ์/สาขา (ใช้สั่งผลิต)
CREATE VIEW v_report_size_by_department AS
SELECT ay.year_be,
       d.code AS dept_code, d.name_th AS dept_name,
       oi.product_name,
       COALESCE(oi.size_label, '-') AS size_label,
       SUM(oi.qty)                                        AS qty_total,
       SUM(oi.qty) FILTER (WHERE o.status IN ('PAID','PICKED_UP')) AS qty_paid,
       SUM(oi.line_total) FILTER (WHERE o.status IN ('PAID','PICKED_UP')) AS amount_paid
FROM order_item oi
JOIN "order" o        ON o.id = oi.order_id AND o.status <> 'CANCELLED'
JOIN applicant a      ON a.id = o.applicant_id
LEFT JOIN department d ON d.id = a.department_id
JOIN academic_year ay ON ay.id = o.academic_year_id
GROUP BY ay.year_be, d.code, d.name_th, oi.product_name, COALESCE(oi.size_label,'-');

-- ยอดเงินสดรายวัน
CREATE VIEW v_cash_daily AS
SELECT cs.id AS cash_session_id, cs.business_date, su.full_name AS staff_name,
       cs.status, cs.expected_total, cs.counted_total, cs.diff_amount,
       count(p.id) AS receipt_count, COALESCE(SUM(p.amount),0) AS cash_total
FROM cash_session cs
JOIN staff_user su ON su.id = cs.staff_id
LEFT JOIN payment p ON p.cash_session_id = cs.id AND p.status = 'APPROVED'
GROUP BY cs.id, su.full_name;

ALTER TABLE department_change_log
  ADD CONSTRAINT department_change_log_staff_fk
  FOREIGN KEY (staff_id) REFERENCES staff_user(id);

-- ---------------------------------------------------------------------
-- 11) แยกคำนำหน้า/ชื่อ/นามสกุล สำหรับค้นหาแบบขึ้นต้นด้วย (prefix search)
-- ---------------------------------------------------------------------
ALTER TABLE applicant
  ADD COLUMN IF NOT EXISTS name_prefix text,
  ADD COLUMN IF NOT EXISTS first_name  text,
  ADD COLUMN IF NOT EXISTS last_name   text;

-- คำนำหน้าชื่อที่พบในประกาศของวิทยาลัย (เรียงจากยาวไปสั้น เพื่อให้ตัดได้ถูกตัว)
CREATE OR REPLACE FUNCTION split_thai_name(p_full text)
RETURNS TABLE (name_prefix text, first_name text, last_name text) AS $$
DECLARE
  v_rest text := btrim(regexp_replace(COALESCE(p_full, ''), '\s+', ' ', 'g'));
  v_prefix text := NULL;
  p text;
BEGIN
  FOREACH p IN ARRAY ARRAY[
    'ว่าที่ร้อยตรีหญิง','ว่าที่ร้อยตรี','เด็กหญิง','เด็กชาย','นางสาว','นาง','นาย','ด.ช.','ด.ญ.','น.ส.'
  ] LOOP
    IF v_rest LIKE p || '%' THEN
      v_prefix := p;
      v_rest := btrim(substr(v_rest, length(p) + 1));
      EXIT;
    END IF;
  END LOOP;

  RETURN QUERY SELECT
    v_prefix,
    NULLIF(split_part(v_rest, ' ', 1), ''),
    NULLIF(btrim(substr(v_rest, length(split_part(v_rest, ' ', 1)) + 1)), '');
END $$ LANGUAGE plpgsql IMMUTABLE;

-- ให้คอลัมน์ย่อยตามหลัง full_name เสมอ (นำเข้า Excel หรือแอดมินแก้ชื่อก็อัปเดตเอง)
CREATE OR REPLACE FUNCTION trg_applicant_name_parts() RETURNS trigger AS $$
DECLARE s record;
BEGIN
  SELECT * INTO s FROM split_thai_name(NEW.full_name);
  NEW.name_prefix := s.name_prefix;
  NEW.first_name  := s.first_name;
  NEW.last_name   := s.last_name;
  RETURN NEW;
END $$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS applicant_name_parts ON applicant;
CREATE TRIGGER applicant_name_parts
  BEFORE INSERT OR UPDATE OF full_name ON applicant
  FOR EACH ROW EXECUTE FUNCTION trg_applicant_name_parts();

-- index สำหรับค้นแบบขึ้นต้นด้วย (LIKE 'คำ%') ทั้งชื่อ นามสกุล และรหัสผู้สมัคร
CREATE INDEX IF NOT EXISTS applicant_first_name_prefix_idx ON applicant (first_name text_pattern_ops);
CREATE INDEX IF NOT EXISTS applicant_last_name_prefix_idx  ON applicant (last_name  text_pattern_ops);
CREATE INDEX IF NOT EXISTS applicant_code_prefix_idx       ON applicant (applicant_code text_pattern_ops);

-- ---------------------------------------------------------------------
-- 12) นับคนที่เปิดเว็บอยู่ตอนนี้ (ใช้ร่วมกันทุก replica)
-- ---------------------------------------------------------------------
CREATE TABLE presence (
  id         uuid PRIMARY KEY,
  replica    text        NOT NULL,
  role       text        NOT NULL DEFAULT 'guest',
  path       text        NOT NULL DEFAULT '/',
  visible    boolean     NOT NULL DEFAULT true,
  last_move  timestamptz NOT NULL DEFAULT now(),
  last_seen  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX presence_last_seen_idx ON presence (last_seen);
