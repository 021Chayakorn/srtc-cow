# -*- coding: utf-8 -*-
"""สร้าง db/init/02_master.sql จากไฟล์ใบสั่งจอง (.xlsx) ของกิจกรรมส่งเสริมสหการ

- อ่านรายการสินค้า + ราคา จากทุกชีตของไฟล์ใบสั่งจองโดยตรง
- สร้าง "ใบสั่งจอง 1 ใบ ต่อ 1 แผนกวิชา" โดยคัดลอกรายการจากชีตต้นแบบของแผนกนั้น

ใช้งาน:
    python3 gen_master.py ["ใบสั่งจอง ปี69.xlsx"] [--year 2570]
"""
import argparse, io, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
OUT  = os.path.join(HERE, '..', 'init', '02_master.sql')
DEFAULT_XLSX = '/Users/baxgmark/Downloads/ใบสั่งจอง ปี69.xlsx'

# ---------------------------------------------------------------- master data
LEVELS = [('PWC', 'ประกาศนียบัตรวิชาชีพ (ปวช.)', '2', 1),
          ('PWS', 'ประกาศนียบัตรวิชาชีพชั้นสูง (ปวส.)', '3', 2),
          ('BTECH', 'เทคโนโลยีบัณฑิต (ทล.บ.)', '7', 3)]

# รหัส (5 หลักแรกของรหัสผู้สมัคร), ชื่อแผนกวิชา, ตัวย่อ, ระดับ, ชีตต้นแบบใบสั่งจอง
DEPTS = [
 ('20101','ช่างยนต์','ชย.','PWC','ชย.ชฟ.ชล.ชก.ชอ.'),
 ('20102','ช่างกลโรงงาน','ชก.','PWC','ชย.ชฟ.ชล.ชก.ชอ.'),
 ('20103','ช่างเชื่อมโลหะ','ชช.','PWC','ชย.ชฟ.ชล.ชก.ชอ.'),
 ('20104','ช่างไฟฟ้ากำลัง','ชฟ.','PWC','ชย.ชฟ.ชล.ชก.ชอ.'),
 ('20105','ช่างอิเล็กทรอนิกส์','ชอ.','PWC','ชย.ชฟ.ชล.ชก.ชอ.'),
 ('20106','ช่างก่อสร้าง','ชส.','PWC','ก่อสร้าง'),
 ('20108','สถาปัตยกรรม','ชถ.','PWC','สถาปัต'),
 ('20122','อุตสาหกรรมยาง','ทย.','PWC','ยาง-สารสนเทศ'),
 ('20127','เมคคาทรอนิกส์และหุ่นยนต์','มค.','PWC','เมคคา'),
 ('20143','ยานยนต์ไฟฟ้า','ยฟ.','PWC','เมคคา'),
 ('21401','การจัดการโลจิสติกส์และซัพพลายเชน','ลจ.','PWC','โลจิสติก'),
 ('21901','เทคโนโลยีสารสนเทศ','ทศ.','PWC','ยาง-สารสนเทศ'),
 ('30101','เทคนิคเครื่องกล','ชย.','PWS','ชย. ชก. ชช.'),
 ('30102','เทคนิคการผลิต','ชก.','PWS','ชย. ชก. ชช.'),
 ('30103','เทคนิคโลหะ','ชช.','PWS','ชย. ชก. ชช.'),
 ('30104','ไฟฟ้ากำลัง','ชฟ.','PWS','ชอ.ชฟ.ชถ.ชส.ทศ.ทย.'),
 ('30105','เทคโนโลยีอิเล็กทรอนิกส์','ชอ.','PWS','ชอ.ชฟ.ชถ.ชส.ทศ.ทย.'),
 ('30106','ช่างก่อสร้าง','ชส.','PWS','ชอ.ชฟ.ชถ.ชส.ทศ.ทย.'),
 ('30108','เทคนิคสถาปัตยกรรม','ชถ.','PWS','ชอ.ชฟ.ชถ.ชส.ทศ.ทย.'),
 ('30122','เทคโนโลยียางและพอลิเมอร์','ทย.','PWS','ชอ.ชฟ.ชถ.ชส.ทศ.ทย.'),
 ('30127','เมคคาทรอนิกส์และหุ่นยนต์','มค.','PWS','เม็คคา โลจิส'),
 ('30143','เทคนิคยานยนต์ไฟฟ้า (ทวิภาคี)','ยฟ.','PWS','ชย. ชก. ชช.'),
 ('31401','การจัดการโลจิสติกส์และซัพพลายเชน (ทวิภาคี)','ลจ.','PWS','เม็คคา โลจิส'),
 ('31901','เทคโนโลยีสารสนเทศ','ทศ.','PWS','ชอ.ชฟ.ชถ.ชส.ทศ.ทย.'),
 # ป.ตรี ไม่มีชีตในไฟล์ใบสั่งจอง — ใช้ชุดพื้นฐานของ ปวส. ไปก่อน (รอสหการยืนยัน)
 ('70401','เทคโนโลยียานยนต์','ทล.ย','BTECH','เม็คคา โลจิส'),
 ('70419','เทคโนโลยีสารสนเทศ','ทล.ท','BTECH','เม็คคา โลจิส'),
]

# ---------------------------------------------------------------- ไซซ์สินค้า
LETTER = ['S','M','L','XL','2XL','3XL','5XL']
SHIRT  = [str(n) for n in range(32, 50, 2)]   # รอบอก (นิ้ว)
PANTS  = [str(n) for n in range(26, 46)]      # เอว (นิ้ว)
SHOE_M = [str(n) for n in range(38, 47)]
SHOE_F = [str(n) for n in range(35, 43)]

# คำสำคัญในชื่อรายการ -> (sku, size_kind, ไซซ์, บังคับสั่งทุกคน)
RULES = [
 ('ชุดพละ',            'PE-SUIT',         'LETTER', LETTER, True),
 ('เสื้อนักเรียน',      'SHIRT-PWC',       'NUMBER', SHIRT,  False),
 ('เสื้อนักศึกษา',      'SHIRT-PWS',       'NUMBER', SHIRT,  False),
 ('โทเร',              'WORKSHIRT-TORAY', 'NUMBER', SHIRT,  False),
 ('เสื้อฝึกงาน',        'WORKSHIRT-KMD',   'NUMBER', SHIRT,  False),
 ('กางเกง',            'PANTS',           'NUMBER', PANTS,  False),
 ('รองเท้าคัตชูชาย',    'SHOE-M',          'NUMBER', SHOE_M, False),
 ('รองเท้าคัตชูหญิง',   'SHOE-F',          'NUMBER', SHOE_F, False),
 ('หัวเข็มขัด',         'BELT',            'NONE',   [],     False),
 ('สมุดปกอ่อน',        'NOTEBOOK',        'NONE',   [],     False),
 ('เน็คไทสีดำ',        'TIE-BLACK',       'NONE',   [],     False),
 ('เน็คไท',            'TIE-NAVY',        'NONE',   [],     False),
 ('กระเป๋า',           'BAG',             'NONE',   [],     False),
 ('ไม้ที',             'TSQUARE',         'NONE',   [],     False),
 ('ฉากสามเหลี่ยม',     'TRIANGLE',        'NONE',   [],     False),
 ('ตะไบ',              'FILE-SOLO',       'NONE',   [],     False),
 ('วงเวียน',           'COMPASS',         'NONE',   [],     False),
 ('ดินสอกด',           'PENCIL',          'NONE',   [],     False),
 ('กระดุม',            'BUTTON-SET',      'NONE',   [],     False),
 ('ฉากปรับมุม',        'ADJ-SQUARE',      'NONE',   [],     False),
 ('สเกล',              'SCALE-INCA',      'NONE',   [],     False),
 ('ทีสไลด์',           'TSLIDE',          'NONE',   [],     False),
 ('หินลับมีด',         'WHETSTONE',       'NONE',   [],     False),
 ('ตลับเมตร',          'TAPE-5M',         'NONE',   [],     False),
]

UNIT_RULES = [('เสื้อ','ตัว'), ('กางเกง','ตัว'), ('ชุด','ชุด'), ('รองเท้า','คู่'),
              ('เน็คไท','เส้น'), ('หัวเข็มขัด','เส้น'), ('กระเป๋า','ใบ'),
              ('ดินสอ','ด้าม'), ('สมุด','ชุด'), ('หิน','ก้อน'), ('กระดุม','ชุด')]

SKIP = ('รวมเงิน', 'ลงชื่อ', 'หมายเหตุ', 'รายการ', 'ระดับ')


def clean(name):
    """ตัดช่องกรอกไซซ์/เบอร์ และช่องว่างซ้ำออกจากชื่อรายการ"""
    s = str(name)
    s = re.sub(r'[-]', '', s)
    s = s.split('\n')[0] if 'ชุดพละ' in s else s.replace('\n', ' ')
    s = re.sub(r'No\.?[\s….….]*', '', s)
    s = re.sub(r'[\s…]*[\.…]{2,}[\s…\.]*$', '', s)
    return re.sub(r'\s+', ' ', s).strip()


def classify(name):
    for kw, sku, kind, sizes, req in RULES:
        if kw in name:
            return sku, kind, sizes, req
    return None, 'NONE', [], False


def unit_of(name):
    for kw, u in UNIT_RULES:
        if kw in name:
            return u
    return 'ชิ้น'


def parse_sheets(path):
    """คืน {ชื่อชีต: [(line_no, ชื่อรายการ, ราคา, หมายเหตุ), ...]}"""
    import openpyxl
    wb = openpyxl.load_workbook(path, data_only=True)
    out = {}
    for ws in wb.worksheets:
        items, started, line = [], False, 0
        for row in ws.iter_rows(max_col=7, values_only=True):
            a = str(row[0]).strip() if row[0] is not None else ''
            name = row[1]
            price = row[2]
            note = str(row[6]).strip() if len(row) > 6 and row[6] else None
            if not started:
                started = (a == 'ที่')
                continue
            if not name:
                continue
            nm = clean(name)
            if not nm or nm.startswith(SKIP) or price is None:
                continue
            try:
                p = float(str(price).replace(',', ''))
            except ValueError:
                continue
            line += 1
            items.append((line, nm, p, note))
        if items:
            out[ws.title] = items
    return out


def q(v):
    if v is None:
        return 'NULL'
    return "'" + str(v).replace("'", "''") + "'"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('xlsx', nargs='?', default=DEFAULT_XLSX)
    ap.add_argument('--year', type=int, default=2570)
    a = ap.parse_args()

    sheets = parse_sheets(a.xlsx)
    missing = {d[4] for d in DEPTS} - set(sheets)
    if missing:
        sys.exit('ไม่พบชีตต้นแบบ: ' + ', '.join(sorted(missing)))

    # รวมสินค้าทุกชีตเป็นแคตตาล็อกกลาง (คีย์ = ชื่อรายการที่ทำความสะอาดแล้ว)
    products, auto = {}, 0
    for items in sheets.values():
        for _, nm, _, _ in items:
            if nm in products:
                continue
            sku, kind, sizes, req = classify(nm)
            if sku is None:
                auto += 1
                sku = 'ITEM-%02d' % auto
            # sku ซ้ำ (เช่น เน็คไท 2 แบบ) -> เติมลำดับ
            base, n = sku, 2
            while sku in {p['sku'] for p in products.values()}:
                sku = f'{base}-{n}'; n += 1
            products[nm] = {'sku': sku, 'name': nm, 'unit': unit_of(nm),
                            'kind': kind, 'sizes': sizes, 'required': req}

    b = io.StringIO(); w = b.write
    w('-- สร้างอัตโนมัติจาก db/scripts/gen_master.py\n')
    w('-- ต้นทาง: %s\n' % os.path.basename(a.xlsx))
    w('-- ใบสั่งจอง: 1 ใบ ต่อ 1 แผนกวิชา (%d ใบ)  สินค้า: %d รายการ\n' % (len(DEPTS), len(products)))
    w('SET search_path = srtc, public;\n\n')

    w('-- ปีการศึกษา\n')
    w('INSERT INTO academic_year (year_be,label,order_open_at,order_close_at,hold_minutes,pickup_date,is_active)\n')
    w("VALUES (%d,'ปีการศึกษา %d', now(), now() + interval '60 days', 2880, DATE '%d-05-10', true);\n\n"
      % (a.year, a.year, a.year - 543 + 1))

    w('-- ระดับการศึกษา\n')
    for c, n, d, o in LEVELS:
        w(f'INSERT INTO education_level (code,name_th,code_digit,sort_order) VALUES ({q(c)},{q(n)},{q(d)},{o});\n')

    w('\n-- แผนกวิชา\n')
    for code, name, short, lvl, _ in DEPTS:
        w('INSERT INTO department (code,name_th,short_name,level_id) '
          f'SELECT {q(code)},{q(name)},{q(short)},id FROM education_level WHERE code={q(lvl)};\n')

    w('\n-- สินค้า + ตัวเลือกไซซ์\n')
    for p in products.values():
        w('INSERT INTO product (sku,name_th,unit,size_kind,size_required) VALUES '
          f"({q(p['sku'])},{q(p['name'])},{q(p['unit'])},{q(p['kind'])},"
          f"{str(bool(p['sizes'])).lower()});\n")
        for i, s in enumerate(p['sizes'], 1):
            w('INSERT INTO product_size (product_id,label,sort_order) '
              f"SELECT id,{q(s)},{i} FROM product WHERE sku={q(p['sku'])};\n")

    w('\n-- ใบสั่งจอง (1 ใบ ต่อ 1 แผนกวิชา)\n')
    level_name = {c: n for c, n, _, _ in LEVELS}
    for code, name, short, lvl, sheet in DEPTS:
        cat_code = 'DEPT-' + code
        lv = {'PWC': 'ปวช.', 'PWS': 'ปวส.', 'BTECH': 'ทล.บ.'}[lvl]
        cat_name = f'ใบสั่งจอง {lv} {name}'
        note = f'คัดลอกรายการจากชีต "{sheet}"'
        if lvl == 'BTECH':
            note += ' (ระดับ ป.ตรี ยังไม่มีใบสั่งจองจริง รอสหการยืนยันรายการ)'
        w(f'\n-- {cat_name}\n')
        w('INSERT INTO catalog (academic_year_id,code,name_th,note) '
          f'SELECT id,{q(cat_code)},{q(cat_name)},{q(note)} FROM academic_year WHERE year_be={a.year};\n')
        w('INSERT INTO catalog_department (catalog_id,department_id) '
          f'SELECT c.id,d.id FROM catalog c, department d '
          f'WHERE c.code={q(cat_code)} AND d.code={q(code)};\n')
        for line, nm, price, item_note in sheets[sheet]:
            p = products[nm]
            w('INSERT INTO catalog_item (catalog_id,product_id,unit_price,line_no,is_required,note) '
              f"SELECT c.id,p.id,{price:g},{line},{str(p['required']).lower()},{q(item_note)} "
              f"FROM catalog c, product p WHERE c.code={q(cat_code)} AND p.sku={q(p['sku'])};\n")

    w("""
-- เจ้าหน้าที่ตัวอย่าง (รหัสผ่าน: changeme — เปลี่ยนทันทีหลังติดตั้ง)
INSERT INTO staff_user (username,password_hash,full_name) VALUES
  ('admin',   crypt('changeme', gen_salt('bf')), 'ผู้ดูแลระบบ'),
  ('finance', crypt('changeme', gen_salt('bf')), 'เจ้าหน้าที่การเงิน'),
  ('issuer',  crypt('changeme', gen_salt('bf')), 'เจ้าหน้าที่จ่ายของ'),
  ('teacher', crypt('changeme', gen_salt('bf')), 'ครูที่ปรึกษา (ตัวอย่าง)');
INSERT INTO staff_user_role (staff_id,role)
SELECT id,'ADMIN'::staff_role   FROM staff_user WHERE username='admin'
UNION ALL SELECT id,'FINANCE'::staff_role FROM staff_user WHERE username IN ('admin','finance')
UNION ALL SELECT id,'ISSUER'::staff_role  FROM staff_user WHERE username IN ('admin','issuer')
UNION ALL SELECT id,'TEACHER'::staff_role FROM staff_user WHERE username='teacher';

-- ค่าตั้งค่าระบบ
INSERT INTO app_setting (key,value) VALUES
  ('promptpay', '{"type":"EWALLET","target":"0000000000","name":"กิจกรรมส่งเสริมสหการ วท.สุราษฎร์ธานี"}'),
  ('slip',      '{"max_size_mb":5,"accept":["image/jpeg","image/png","application/pdf"]}'),
  ('notify',    '{"before_expire_minutes":360,"channel":"SMS"}'),
  ('login',     '{"max_fail":5,"lock_minutes":15}');
""")

    open(OUT, 'w', encoding='utf-8').write(b.getvalue())
    print('เขียน %s' % os.path.abspath(OUT))
    print('ชีตที่อ่านได้: %d | สินค้า: %d | ใบสั่งจอง: %d' % (len(sheets), len(products), len(DEPTS)))
    for s, items in sheets.items():
        print('  - %-24s %d รายการ' % (s, len(items)))


if __name__ == '__main__':
    main()
