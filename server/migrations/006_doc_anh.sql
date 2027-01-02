-- AI đọc ảnh bài viết tay. Chỉ thêm bảng và cột mới, không đụng dữ liệu đang có. Chạy lại nhiều lần được.
CREATE TABLE IF NOT EXISTS exam_reads (
  attempt_id text NOT NULL REFERENCES exam_attempts (id) ON DELETE CASCADE,
  q text NOT NULL,
  pics jsonb NOT NULL DEFAULT '[]',         -- chữ đọc được của từng ảnh, theo đúng thứ tự: [{ i: mã ảnh, t: chữ, l: chỗ hai lần đọc ra hai số [{ a, b, o: chỗ trong ảnh }], n: [số kết quả đã soát, tất cả], x: chưa soát được số nào }]
  steps jsonb NOT NULL DEFAULT '[]',        -- nhận xét từng ý của đáp án: [{ v: mức, t: lí do }]
  note text NOT NULL DEFAULT '',            -- lời nhận xét gợi ý để cô gửi em
  sig text NOT NULL DEFAULT '',             -- dấu của đáp án và bài làm lúc so: đổi một trong hai thì nhận xét cũ không dùng nữa
  kind text NOT NULL DEFAULT '',
  at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (attempt_id, q)
);
-- Lượt AI đã dùng mỗi ngày, để cô biết còn bao nhiêu
CREATE TABLE IF NOT EXISTS ai_usage (
  day date PRIMARY KEY,
  n real NOT NULL DEFAULT 0,
  calls int NOT NULL DEFAULT 0
);
ALTER TABLE exam_photos ADD COLUMN IF NOT EXISTS told boolean NOT NULL DEFAULT false; -- lúc gửi ảnh, em đã thấy dòng báo ảnh được gửi cho AI đọc
