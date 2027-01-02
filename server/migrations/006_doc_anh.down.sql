-- Gỡ phần AI đọc ảnh. Mất chữ máy đã đọc và nhận xét của máy; ảnh, bài làm và điểm cô chốt không bị ảnh hưởng. Chỉ chạy tay khi thật sự muốn bỏ tính năng này.
DROP TABLE IF EXISTS exam_reads;
DROP TABLE IF EXISTS ai_usage;
ALTER TABLE exam_photos DROP COLUMN IF EXISTS told;
