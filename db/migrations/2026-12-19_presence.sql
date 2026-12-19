-- ตารางนับคนที่เปิดเว็บอยู่ตอนนี้ — ใช้ร่วมกันทุก replica ของเว็บ
BEGIN;
SET search_path = srtc, public;

CREATE TABLE IF NOT EXISTS presence (
  id         uuid PRIMARY KEY,
  replica    text        NOT NULL,
  role       text        NOT NULL DEFAULT 'guest',
  path       text        NOT NULL DEFAULT '/',
  visible    boolean     NOT NULL DEFAULT true,
  last_move  timestamptz NOT NULL DEFAULT now(),
  last_seen  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS presence_last_seen_idx ON presence (last_seen);

COMMIT;
