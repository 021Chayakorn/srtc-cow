-- อนุญาตให้ 1 คนมีหลายบิล (สั่งเพิ่มหลังชำระแล้ว) แต่มีบิลค้างชำระได้ทีละ 1 ใบ
BEGIN;
DROP INDEX IF EXISTS srtc.order_one_active_per_applicant;
CREATE UNIQUE INDEX order_one_active_per_applicant
  ON srtc."order" (applicant_id, academic_year_id)
  WHERE status IN ('DRAFT','PENDING_PAYMENT','SLIP_REVIEW');
COMMIT;
