# -*- coding: utf-8 -*-
"""นำเข้ารายชื่อผู้มีสิทธิ์จากไฟล์ Excel ของวิทยาลัย → ตาราง srtc.applicant

ใช้งาน:
    python3 import_applicants.py "<ไฟล์.xlsx>" --year 2570 --round "รอบโควตา" --sql out.sql
    python3 import_applicants.py "<ไฟล์.xlsx>" --year 2570 --dsn postgres://...

รูปแบบไฟล์ที่รองรับ: แต่ละชีต = ระดับการศึกษา, แถวหัวตาราง = ลำดับ|รหัสผู้สมัคร|ชื่อ-นามสกุล|หมายเหตุ
ระดับ/สาขาวิชา อ่านจากรหัสผู้สมัคร (หลักที่ 1 = ระดับ, 5 หลักแรก = รหัสสาขา)
"""
import argparse, re, sys

PREFIXES = ('นาย', 'นางสาว', 'นาง', 'เด็กชาย', 'เด็กหญิง')


def split_name(raw):
    s = re.sub(r'\s+', ' ', str(raw)).strip()
    for p in PREFIXES:
        if s.startswith(p):
            return p, s[len(p):].strip()
    return None, s


def read_rows(path):
    import openpyxl
    wb = openpyxl.load_workbook(path, data_only=True, read_only=True)
    rows = []
    for ws in wb.worksheets:
        for r in ws.iter_rows(values_only=True):
            if len(r) < 3:
                continue
            code = str(r[1]).strip() if r[1] is not None else ''
            name = str(r[2]).strip() if r[2] is not None else ''
            if not re.fullmatch(r'\d{9,13}', code) or not name:
                continue
            note = str(r[3]).strip() if len(r) > 3 and r[3] else None
            rows.append({'sheet': ws.title, 'code': code, 'name': name, 'note': note})
    return rows


def q(v):
    if v is None:
        return 'NULL'
    return "'" + str(v).replace("'", "''") + "'"


def to_sql(rows, year, round_name, file_name):
    out = [f"-- นำเข้าจาก {file_name} ({len(rows)} รายการ)",
           'SET search_path = srtc, public;',
           'BEGIN;']
    out.append(
        "INSERT INTO applicant_import (academic_year_id,file_name,row_total,row_inserted) "
        f"SELECT id,{q(file_name)},{len(rows)},{len(rows)} FROM academic_year WHERE year_be={year};")
    for r in rows:
        prefix, _ = split_name(r['name'])
        full = re.sub(r'\s+', ' ', r['name']).strip()
        dept = r['code'][:5]
        out.append(
            "INSERT INTO applicant (academic_year_id,applicant_code,full_name,department_id,level_id,round_name,note) "
            f"SELECT ay.id,{q(r['code'])},{q(full)},d.id,d.level_id,{q(round_name)},{q(r['note'])} "
            f"FROM academic_year ay LEFT JOIN department d ON d.code={q(dept)} "
            f"WHERE ay.year_be={year} "
            "ON CONFLICT (academic_year_id,applicant_code) DO UPDATE "
            "SET full_name=EXCLUDED.full_name, department_id=EXCLUDED.department_id, "
            "level_id=EXCLUDED.level_id;")
    out.append('COMMIT;')
    return '\n'.join(out) + '\n'


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('xlsx')
    ap.add_argument('--year', type=int, required=True)
    ap.add_argument('--round', default='รอบโควตา')
    ap.add_argument('--sql', help='เขียนออกเป็นไฟล์ .sql แทนการต่อฐานข้อมูล')
    ap.add_argument('--dsn', help='เช่น postgres://srtc:srtc@localhost:5432/srtc')
    a = ap.parse_args()

    rows = read_rows(a.xlsx)
    if not rows:
        sys.exit('ไม่พบข้อมูลผู้สมัครในไฟล์นี้')
    sql = to_sql(rows, a.year, a.round, a.xlsx.split('/')[-1])

    if a.sql:
        open(a.sql, 'w', encoding='utf-8').write(sql)
        print(f'เขียน {a.sql} แล้ว ({len(rows)} รายการ)')
    elif a.dsn:
        import psycopg
        with psycopg.connect(a.dsn) as conn:
            conn.execute(sql)
        print(f'นำเข้า {len(rows)} รายการเรียบร้อย')
    else:
        sys.stdout.write(sql)


if __name__ == '__main__':
    main()
