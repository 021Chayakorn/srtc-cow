# ฐานข้อมูลระบบสั่งจองเครื่องแบบ/อุปกรณ์ (srtc)

PostgreSQL 16 รันบน container `srtc-db` ทุกตารางอยู่ใน schema `srtc`

## เริ่มใช้งาน

```bash
docker compose up -d db adminer
```

- Postgres: `localhost:5432` db/user/pass = `srtc` / `srtc` / `srtc_dev_password`
- Adminer: http://localhost:8080
- ไฟล์ใน `db/init/` รันเฉพาะตอนสร้าง volume ครั้งแรก ถ้าแก้ schema ให้ `docker compose down -v` แล้ว up ใหม่

## ไฟล์

| ไฟล์ | หน้าที่ |
|---|---|
| `db/init/01_schema.sql` | ตาราง/ทริกเกอร์/วิวทั้งหมด |
| `db/init/02_master.sql` | ข้อมูลตั้งต้น (สร้างอัตโนมัติ ห้ามแก้มือ) |
| `db/init/03_applicants.sql` | รายชื่อผู้มีสิทธิ์ (สร้างอัตโนมัติ) |
| `db/scripts/gen_master.py` | อ่านไฟล์ใบสั่งจอง .xlsx → `02_master.sql` |
| `db/scripts/import_applicants.py` | อ่านไฟล์รายชื่อ .xlsx → SQL หรือยิงเข้า DB ตรง |

สร้างข้อมูลใหม่เมื่อสหการส่งไฟล์ปีถัดไป:

```bash
python3 db/scripts/gen_master.py "ใบสั่งจอง ปี70.xlsx" --year 2571
```

```bash
python3 db/scripts/import_applicants.py "รายชื่อ.xlsx" --year 2571 --round "รอบปกติ" --sql db/init/03_applicants.sql
```

## โครงสร้างหลัก

```
academic_year ──< catalog ──< catalog_item >── product ──< product_size
                     │
                     └──< catalog_department >── department >── education_level
                                                    │
applicant >── department                            │
   │                                                │
   └──< "order" >── catalog_item (ผ่าน order_item)  │
          ├──< order_item ──< pickup_item
          ├──< order_status_history
          ├──< payment ──< receipt
          │        └── cash_session
          └──< pickup
```

- **ใบสั่งจอง 1 ใบ = 1 แผนกวิชา** (`catalog` ผูก `department` ผ่าน `catalog_department`) ราคาเก็บที่ `catalog_item` จึงตั้งราคาต่างกันรายแผนกได้ เช่น รองเท้าชายของช่างก่อสร้าง 850 บาท แผนกอื่น 580 บาท
- `order_item` เก็บ snapshot ชื่อ+ราคา กันข้อมูลเพี้ยนเมื่อแอดมินแก้ราคาภายหลัง
- สถานะออเดอร์: `PENDING_PAYMENT → SLIP_REVIEW → PAID → PICKED_UP` / `CANCELLED` บันทึกทุกการเปลี่ยนลง `order_status_history` อัตโนมัติ
- `expire_pending_orders()` ให้ cron เรียกเพื่อยกเลิกออเดอร์ที่เลยกำหนดชำระ
- วิวรายงาน: `v_order_summary`, `v_report_size_by_department`, `v_cash_daily`

## ข้อมูลในระบบตอนนี้ (ปีการศึกษา 2570)

| รายการ | จำนวน |
|---|---|
| แผนกวิชา | 26 |
| ใบสั่งจอง (1 ใบ/แผนก) | 26 |
| สินค้า | 24 (ไซซ์ 80 ตัวเลือก) |
| รายการราคาในใบสั่งจอง | 302 |
| ผู้มีสิทธิ์ (รอบโควตา) | 1,499 |

## ข้อสังเกต

- ไฟล์รายชื่อมีรหัสผู้สมัครซ้ำข้ามชีต 10 รายการ จึงเหลือ 1,499 จาก 1,509 แถว (ระบบใช้ `ON CONFLICT ... DO UPDATE`)
- ระดับ ป.ตรี (70401, 70419) ยังไม่มีใบสั่งจองจริงในไฟล์ Excel จึงใช้ชุดพื้นฐานของ ปวส. ไปก่อน — ดูคอลัมน์ `catalog.note`
- ตัวเลือกไซซ์เสื้อ/กางเกง/รองเท้าเป็นค่าเริ่มต้นที่ตั้งไว้ (เสื้อ 32–48, เอว 26–45, รองเท้าชาย 38–46, หญิง 35–42) แก้ได้ที่ตาราง `product_size`
- รหัสผ่านเจ้าหน้าที่ตั้งต้นคือ `changeme` ต้องเปลี่ยนก่อนใช้งานจริง
