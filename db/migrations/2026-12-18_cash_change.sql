-- บันทึกเงินที่รับมาและเงินทอน ตอนเจ้าหน้าที่รับเงินสด
BEGIN;
SET search_path = srtc, public;

ALTER TABLE payment
  ADD COLUMN IF NOT EXISTS cash_received numeric(12,2);

-- เงินทอน = เงินที่รับมา − ยอดที่ต้องชำระ (คำนวณให้อัตโนมัติ)
ALTER TABLE payment
  ADD COLUMN IF NOT EXISTS cash_change numeric(12,2)
  GENERATED ALWAYS AS (GREATEST(COALESCE(cash_received, 0) - amount, 0)) STORED;

-- รับเงินมาต้องไม่น้อยกว่ายอดที่ต้องชำระ (ถ้าบันทึกไว้)
ALTER TABLE payment DROP CONSTRAINT IF EXISTS payment_cash_received_ck;
ALTER TABLE payment
  ADD CONSTRAINT payment_cash_received_ck
  CHECK (cash_received IS NULL OR cash_received >= amount);

COMMIT;
