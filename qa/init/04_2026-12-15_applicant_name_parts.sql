-- แยกคำนำหน้า / ชื่อ / นามสกุล ออกจาก full_name เพื่อค้นหาแบบขึ้นต้นด้วย (prefix search)
BEGIN;
SET search_path = srtc, public;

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

-- เติมข้อมูลเดิมทั้งหมด
UPDATE applicant a
   SET name_prefix = s.name_prefix, first_name = s.first_name, last_name = s.last_name
  FROM (SELECT x.id, p.* FROM applicant x, LATERAL split_thai_name(x.full_name) p) s
 WHERE s.id = a.id
   AND (a.first_name IS NULL OR a.first_name IS DISTINCT FROM s.first_name);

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

COMMIT;
