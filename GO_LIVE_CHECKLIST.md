# เช็กลิสต์ก่อนเปิดใช้งานจริง

ทุกขั้นตอนที่มีเครื่องหมาย ⚠️ แตะ production — ต้องได้รับอนุญาตก่อนทำทุกครั้ง

## 1. สำรองข้อมูลและซ้อมกู้คืน

```bash
ssh baxgmark@100.102.178.2 'docker exec srtc-db pg_dump -U srtc --clean --if-exists --no-owner --no-privileges srtc' > srtc-backup-$(date +%Y%m%d-%H%M).sql
```

ซ้อมกู้ลงฐานข้อมูลใหม่ (ไม่แตะตัวจริง) — **ต้องสร้าง schema ก่อน** เพราะไฟล์จาก `pg_dump --clean`
มีคำสั่งที่อ้างถึงชนิดข้อมูลใน schema `srtc` ก่อนบรรทัด `CREATE SCHEMA`

```bash
ssh baxgmark@100.102.178.2 'docker exec srtc-db psql -U srtc -d postgres -c "CREATE DATABASE srtc_drill;"'
```

```bash
ssh baxgmark@100.102.178.2 'docker exec -i srtc-db psql -U srtc -d srtc_drill -q -v ON_ERROR_STOP=1' < db/init/01_schema.sql
```

```bash
ssh baxgmark@100.102.178.2 'docker exec -i srtc-db psql -U srtc -d srtc_drill --set ON_ERROR_STOP=on --single-transaction -q' < srtc-backup-XXXX.sql
```

ตรวจว่าจำนวนตรงกับตัวจริง แล้วลบฐานซ้อมทิ้ง

```bash
ssh baxgmark@100.102.178.2 'docker exec srtc-db psql -U srtc -d srtc_drill -c "SELECT (SELECT count(*) FROM srtc.applicant) applicants, (SELECT count(*) FROM srtc.\"order\") orders, (SELECT count(*) FROM srtc.receipt) receipts;"'
```

หมายเหตุ: ปุ่ม "กู้คืน" ในหน้าแอดมินใช้กับฐานข้อมูลที่มี schema อยู่แล้ว (กรณีปกติ) ทดสอบแล้วทำงานถูกต้อง

## 2. ปิดโหมดทดสอบ ⚠️

เข้า `/admin/settings` → การ์ด "โหมดการใช้งาน" → ต้องแสดงว่าอยู่ที่ **ใช้งานจริง**
ตรวจซ้ำที่ฐานข้อมูล (ต้องได้ `live`)

```bash
ssh baxgmark@100.102.178.2 'docker exec srtc-db psql -U srtc -d srtc -t -c "SELECT value FROM srtc.app_setting WHERE key = '"'"'mode'"'"';"'
```

## 3. ตรวจว่าต่อฐานข้อมูลจริง ⚠️

```bash
ssh baxgmark@100.102.178.2 'docker exec srtc-cow-web-1 printenv DATABASE_URL'
```

ต้องลงท้ายด้วย `/srtc` (ไม่ใช่ `/srtc_test`) และแบนเนอร์สีส้ม "โหมดทดสอบ" ต้องหายจากทุกหน้า

## 4. ล้างข้อมูลทดลอง ⚠️

ดูก่อนว่ามีอะไรค้างอยู่

```bash
ssh baxgmark@100.102.178.2 'docker exec srtc-db psql -U srtc -d srtc -c "SELECT status, count(*) FROM srtc.\"order\" GROUP BY status ORDER BY 2 DESC;"'
```

ถ้าต้องล้างทั้งหมด ใช้ปุ่ม "รีเซ็ต" ในหน้าแอดมิน (พิมพ์ยืนยันคำว่า `RESET`) — ล้างเฉพาะใบสั่งจอง/ชำระเงิน/ใบเสร็จ
ไม่แตะรายชื่อนักเรียนและสินค้า **สำรองข้อมูลก่อนทุกครั้ง**

## 5. รีเซ็ตเลขใบเสร็จ ⚠️

เลขใบสั่งจอง/ใบเสร็จมาจากตาราง `doc_counter` (แยกตามปีการศึกษาและชนิดเอกสาร)

```bash
ssh baxgmark@100.102.178.2 'docker exec srtc-db psql -U srtc -d srtc -c "SELECT * FROM srtc.doc_counter;"'
```

เริ่มนับใหม่ที่ 1 (ทำได้เฉพาะตอนไม่มีใบเสร็จค้างในระบบ ไม่งั้นเลขจะซ้ำ)

```bash
ssh baxgmark@100.102.178.2 'docker exec srtc-db psql -U srtc -d srtc -c "TRUNCATE srtc.doc_counter;"'
```

## 6. ตรวจค่าตั้งก่อนเปิด ⚠️

- ปีการศึกษาที่ใช้งาน (`/admin/settings` → ปีการศึกษา) ตรงกับปีที่จะเปิดรับ
- พร้อมเพย์: เลขบัญชี/ชื่อบัญชีถูกต้อง ลองสแกน QR จริงหนึ่งครั้งด้วยแอปธนาคาร (ยังไม่ต้องโอน)
- เปิด/ปิดการโอนเงิน และการสั่งจอง ตั้งค่าตามที่ต้องการ
- รายการ "บังคับซื้อ" ของแต่ละแผนกถูกต้อง
- บัญชีเจ้าหน้าที่: เปลี่ยนรหัสผ่านเริ่มต้นทุกบัญชีที่ยังเป็น `changeme`
- บัญชีกลาง `admin` (ชื่อ "ผู้ดูแลระบบ") จะไปขึ้นบนใบเสร็จ — ให้แต่ละคนใช้บัญชีของตัวเอง

## 7. วิธี rollback ⚠️

ย้อนโค้ดกลับรุ่นก่อนหน้า (ข้อมูลไม่ถูกแตะ)

```bash
ssh baxgmark@100.102.178.2 'cd ~/srtc-cow && git log --oneline -5'
```

```bash
ssh baxgmark@100.102.178.2 'cd ~/srtc-cow && git checkout <commit-ก่อนหน้า> && docker compose up -d --build web'
```

ย้อนข้อมูลกลับจากไฟล์สำรอง (ข้อมูลที่เกิดหลังเวลาสำรองจะหาย — ยืนยันก่อนทำ)

```bash
ssh baxgmark@100.102.178.2 'docker exec -i srtc-db psql -U srtc -d srtc --set ON_ERROR_STOP=on --single-transaction -q' < srtc-backup-XXXX.sql
```

ถ้าเว็บล่มอย่างเดียว ลองรีสตาร์ตก่อน

```bash
ssh baxgmark@100.102.178.2 'cd ~/srtc-cow && docker compose restart web'
```

## 8. เฝ้าดูวันเปิดใช้งาน

- หน้า `/admin/dev` — จำนวนคนออนไลน์ สถานะฐานข้อมูล และการทำงานล่าสุด (เรียลไทม์)
- ดู error ของเว็บ

```bash
ssh baxgmark@100.102.178.2 'cd ~/srtc-cow && docker compose logs --tail 100 web | grep -E "⨯|Error"'
```

- ดูจำนวนการเชื่อมต่อฐานข้อมูล (ค่าปกติควรต่ำกว่า 80)

```bash
ssh baxgmark@100.102.178.2 'docker exec srtc-db psql -U srtc -d srtc -t -c "SELECT count(*) FROM pg_stat_activity WHERE datname='"'"'srtc'"'"';"'
```
