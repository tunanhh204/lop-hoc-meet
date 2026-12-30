-- Bài thi trực tuyến. Chỉ thêm bảng mới, không đụng bảng đang có. Chạy lại nhiều lần được.
CREATE TABLE IF NOT EXISTS exams (
  id text PRIMARY KEY,
  class_id text NOT NULL,
  created_by int,
  title text NOT NULL DEFAULT '',
  content jsonb NOT NULL DEFAULT '{}',      -- phần gửi cho học sinh: câu hỏi, phương án, điểm từng câu
  answers jsonb NOT NULL DEFAULT '{}',      -- đáp án, lời giải, thang điểm: chỉ cô giáo xem
  settings jsonb NOT NULL DEFAULT '{}',
  n int NOT NULL DEFAULT 0,
  total numeric NOT NULL DEFAULT 0,
  minutes int NOT NULL DEFAULT 0,           -- 0: không giới hạn thời gian
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'open', 'closed')),
  opens_at timestamptz,
  closes_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  published_at timestamptz
);
CREATE INDEX IF NOT EXISTS exams_class ON exams (class_id, created_at);
-- Hình trong đề
CREATE TABLE IF NOT EXISTS exam_images (
  exam_id text NOT NULL REFERENCES exams (id) ON DELETE CASCADE,
  id text NOT NULL,
  type text NOT NULL,
  bytes bytea NOT NULL,
  PRIMARY KEY (exam_id, id)
);
-- Bài làm. Cô cho làm lại thì bài cũ được giữ, chỉ ghi void_at.
CREATE TABLE IF NOT EXISTS exam_attempts (
  id text PRIMARY KEY,
  exam_id text NOT NULL REFERENCES exams (id) ON DELETE CASCADE,
  student_id text NOT NULL,
  seed text NOT NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  deadline timestamptz,
  saved_at timestamptz,
  submitted_at timestamptz,
  auto boolean NOT NULL DEFAULT false,      -- hết giờ, máy tự nộp
  late int NOT NULL DEFAULT 0,              -- số giây nộp trễ do mất mạng
  answers jsonb NOT NULL DEFAULT '{}',
  rev int NOT NULL DEFAULT 0,
  away_n int NOT NULL DEFAULT 0,            -- số lần rời trang làm bài
  away_sec int NOT NULL DEFAULT 0,
  marks jsonb NOT NULL DEFAULT '{}',        -- điểm máy chấm và điểm gợi ý từng câu
  manual jsonb NOT NULL DEFAULT '{}',       -- điểm cô chốt từng câu
  score numeric,
  done boolean NOT NULL DEFAULT false,      -- đã đủ điểm mọi câu
  graded_at timestamptz,
  void_at timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS exam_attempts_one ON exam_attempts (exam_id, student_id) WHERE void_at IS NULL;
CREATE INDEX IF NOT EXISTS exam_attempts_due ON exam_attempts (deadline) WHERE submitted_at IS NULL AND void_at IS NULL;
-- Ảnh bài viết tay. Tự xoá sau 30 ngày.
CREATE TABLE IF NOT EXISTS exam_photos (
  id text PRIMARY KEY,
  attempt_id text NOT NULL REFERENCES exam_attempts (id) ON DELETE CASCADE,
  q text NOT NULL,
  type text NOT NULL,
  bytes bytea NOT NULL,
  at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS exam_photos_attempt ON exam_photos (attempt_id, q, at);
CREATE INDEX IF NOT EXISTS exam_photos_expire ON exam_photos (expires_at);
