-- Làm bài thi trên máy khác. Chỉ thêm bảng và cột mới, không đụng dữ liệu đang có. Chạy lại nhiều lần được.
-- Mỗi máy nối thêm có một khoá riêng nằm trong trình duyệt của em, trỏ về đúng em đó.
CREATE TABLE IF NOT EXISTS exam_devices (
  id text PRIMARY KEY,                      -- mã băm của khoá, không lưu khoá gốc
  student_id text NOT NULL,
  label text NOT NULL DEFAULT '',           -- để cô dễ nhận: "iPhone, Safari"
  via text NOT NULL DEFAULT '',             -- 'ma': em tự nối bằng mã từ máy cũ; 'co': cô cho vào
  added_by int,                             -- tài khoản đã cho vào
  created_at timestamptz NOT NULL DEFAULT now(),
  seen_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS exam_devices_student ON exam_devices (student_id);
CREATE INDEX IF NOT EXISTS students_keep ON students (keep_hash);
ALTER TABLE exam_attempts ADD COLUMN IF NOT EXISTS devs jsonb NOT NULL DEFAULT '[]';     -- em đã làm trên những máy nào, từ lúc nào
ALTER TABLE exam_attempts ADD COLUMN IF NOT EXISTS away_log jsonb NOT NULL DEFAULT '[]'; -- từng lần rời trang: lúc nào, bao lâu, ở câu mấy
