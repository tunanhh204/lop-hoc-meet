-- Gỡ phần làm bài trên máy khác. Các máy đã nối phải nối lại; đề, bài làm và điểm không bị ảnh hưởng. Chỉ chạy tay khi thật sự muốn bỏ tính năng này.
DROP TABLE IF EXISTS exam_devices;
DROP INDEX IF EXISTS students_keep;
ALTER TABLE exam_attempts DROP COLUMN IF EXISTS devs;
ALTER TABLE exam_attempts DROP COLUMN IF EXISTS away_log;
