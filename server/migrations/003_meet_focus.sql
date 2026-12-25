-- MEET FOCUS (tiện ích 3.0). Chỉ THÊM bảng và cột, không sửa hay xoá dữ liệu cũ. Chạy lại nhiều lần được.
-- Gỡ ra khi cần: 003_meet_focus.down.sql (chạy tay, có sao lưu trước).

-- Lớp thuộc tài khoản nào. NULL = lớp tạo từ trước, mọi tài khoản cùng dùng như cũ.
ALTER TABLE classes ADD COLUMN IF NOT EXISTS owner_id integer;
DO $$ BEGIN
  IF to_regclass('admin_users') IS NOT NULL AND NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'classes_owner_fk') THEN
    ALTER TABLE classes ADD CONSTRAINT classes_owner_fk FOREIGN KEY (owner_id) REFERENCES admin_users(id) ON DELETE SET NULL;
  END IF;
END $$;

-- Một em học được nhiều lớp với cùng một tiện ích.
CREATE TABLE IF NOT EXISTS class_students (
  code text NOT NULL, student_id text NOT NULL REFERENCES students(id), joined_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (code, student_id));
CREATE INDEX IF NOT EXISTS class_students_student ON class_students(student_id);
INSERT INTO class_students(code, student_id, joined_at) SELECT code, id, created_at FROM students WHERE code IS NOT NULL ON CONFLICT DO NOTHING;

-- Máy đã cài tiện ích, kèm phiên bản và tình trạng quyền gỡ (độc lập hoàn toàn với buổi học).
CREATE TABLE IF NOT EXISTS extension_devices (
  id text PRIMARY KEY, student_id text NOT NULL REFERENCES students(id),
  ext_id text, version text, prev_version text, install_type text, may_disable boolean,
  version_status text NOT NULL DEFAULT 'UNKNOWN_VERSION', update_error text,
  registered_at timestamptz NOT NULL DEFAULT now(), last_seen_at timestamptz, last_check_at timestamptz, last_update_at timestamptz,
  uninstall_status text NOT NULL DEFAULT 'UNMANAGED' CHECK (uninstall_status IN
    ('UNMANAGED','MANAGED_REQUIRED','PENDING_APPROVAL','POLICY_SYNC_PENDING','UNINSTALL_ALLOWED','REJECTED','EXPIRED','REVOKED','REMOVED_CONFIRMED')),
  uninstall_until timestamptz, uninstall_by integer, bye text UNIQUE NOT NULL, removed_at timestamptz);
CREATE INDEX IF NOT EXISTS extension_devices_student ON extension_devices(student_id);
ALTER TABLE student_devices ADD COLUMN IF NOT EXISTS device_id text REFERENCES extension_devices(id);
-- Khoá khôi phục để trong trình duyệt của em: cài lại tiện ích vẫn là học sinh cũ, không sinh thêm dòng. Chỉ lưu dạng băm.
ALTER TABLE students ADD COLUMN IF NOT EXISTS keep_hash text;

-- Buổi học: giờ kết thúc, chế độ tập trung của cả lớp. focus_rev tăng mỗi lần cô đổi gì đó.
ALTER TABLE class_sessions ADD COLUMN IF NOT EXISTS ends_at timestamptz, ADD COLUMN IF NOT EXISTS focus text NOT NULL DEFAULT 'OFF',
  ADD COLUMN IF NOT EXISTS focus_rev int NOT NULL DEFAULT 0, ADD COLUMN IF NOT EXISTS focus_cfg jsonb, ADD COLUMN IF NOT EXISTS break_until timestamptz;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'class_sessions_focus_ck') THEN
    ALTER TABLE class_sessions ADD CONSTRAINT class_sessions_focus_ck CHECK (focus IN ('OFF','ON','PAUSED'));
  END IF;
END $$;
CREATE TABLE IF NOT EXISTS focus_policies (
  code text PRIMARY KEY, cfg jsonb NOT NULL, updated_by integer, updated_at timestamptz NOT NULL DEFAULT now());

-- Mỗi em trong một buổi: chỉnh riêng, nghỉ, thoát khẩn cấp, số liệu gộp (ghi tối đa 30 giây một lần).
CREATE TABLE IF NOT EXISTS session_members (
  session_id text NOT NULL REFERENCES class_sessions(id), student_id text NOT NULL REFERENCES students(id), device_id text REFERENCES extension_devices(id),
  joined_at timestamptz, last_seen_at timestamptz, ended_at timestamptz, -- joined_at trống: cô đã chỉnh riêng nhưng em chưa vào
  mode text CHECK (mode IN ('ON','OFF')), break_until timestamptz, exit_at timestamptz, exit_reason text, left_at timestamptz,
  away_count int NOT NULL DEFAULT 0, away_seconds int NOT NULL DEFAULT 0, tab_count int NOT NULL DEFAULT 0, blocked_count int NOT NULL DEFAULT 0,
  PRIMARY KEY (session_id, student_id));
CREATE INDEX IF NOT EXISTS session_members_student ON session_members(student_id);

-- Sự kiện tập trung. id do tiện ích tạo nên gửi lại không bị ghi trùng. Không lưu địa chỉ trang em mở.
CREATE TABLE IF NOT EXISTS focus_events (
  id text PRIMARY KEY, session_id text NOT NULL REFERENCES class_sessions(id), student_id text NOT NULL REFERENCES students(id),
  type text NOT NULL, at timestamptz NOT NULL, seconds int, created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS focus_events_student ON focus_events(student_id, at DESC);
CREATE INDEX IF NOT EXISTS focus_events_session ON focus_events(session_id, at);

-- Website cô cho phép: cả lớp (student_id NULL) hoặc riêng một em, có thể có hạn.
CREATE TABLE IF NOT EXISTS allowed_sites (
  id text PRIMARY KEY, code text NOT NULL, student_id text REFERENCES students(id), label text NOT NULL, patterns text[] NOT NULL CHECK (cardinality(patterns) BETWEEN 1 AND 8),
  enabled boolean NOT NULL DEFAULT true, expires_at timestamptz, created_by integer, created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS allowed_sites_code ON allowed_sites(code);

CREATE TABLE IF NOT EXISTS leave_requests (
  id text PRIMARY KEY, session_id text NOT NULL REFERENCES class_sessions(id), student_id text NOT NULL REFERENCES students(id),
  kind text NOT NULL CHECK (kind IN ('break','leave')), reason text NOT NULL DEFAULT '', minutes int CHECK (minutes BETWEEN 1 AND 60),
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','APPROVED','REJECTED','CANCELLED')),
  requested_at timestamptz NOT NULL DEFAULT now(), decided_at timestamptz, decided_by integer);
CREATE UNIQUE INDEX IF NOT EXISTS leave_requests_one ON leave_requests(session_id, student_id) WHERE status = 'PENDING';

-- Gỡ tiện ích: yêu cầu của em, và mã dùng một lần cô cấp (chỉ lưu dạng băm).
CREATE TABLE IF NOT EXISTS uninstall_requests (
  id text PRIMARY KEY, student_id text NOT NULL REFERENCES students(id), device_id text NOT NULL REFERENCES extension_devices(id), reason text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'PENDING_APPROVAL' CHECK (status IN ('PENDING_APPROVAL','APPROVED','REJECTED','REVOKED')),
  requested_at timestamptz NOT NULL DEFAULT now(), decided_at timestamptz, decided_by integer);
CREATE UNIQUE INDEX IF NOT EXISTS uninstall_requests_one ON uninstall_requests(device_id) WHERE status = 'PENDING_APPROVAL';
CREATE TABLE IF NOT EXISTS uninstall_tokens (
  id text PRIMARY KEY, token_hash text NOT NULL, student_id text NOT NULL REFERENCES students(id), device_id text NOT NULL REFERENCES extension_devices(id),
  created_by integer, created_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz NOT NULL, used_at timestamptz, revoked_at timestamptz, failed_attempts int NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS uninstall_tokens_device ON uninstall_tokens(device_id, created_at DESC);

-- Chính sách phiên bản tiện ích. Bản đang áp dụng = bản PUBLISHED mới nhất đã tới giờ hiệu lực.
CREATE TABLE IF NOT EXISTS extension_releases (
  id serial PRIMARY KEY, version text NOT NULL, minimum_version text, required_version text, extension_id text, notes jsonb NOT NULL DEFAULT '[]',
  update_url text NOT NULL DEFAULT '/cai-dat', dist_ok boolean NOT NULL DEFAULT false, -- admin xác nhận bản này đã tải được ở nơi khác (cửa hàng Chrome)
  force_update boolean NOT NULL DEFAULT false, exact_required boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT','PUBLISHED')), released_on date, published_at timestamptz, effective_at timestamptz,
  created_by integer, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS extension_update_logs (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, device_id text NOT NULL REFERENCES extension_devices(id), student_id text NOT NULL REFERENCES students(id),
  previous_version text, target_version text, actual_version text, status text NOT NULL, error_message text, created_at timestamptz NOT NULL DEFAULT now(), completed_at timestamptz);
CREATE INDEX IF NOT EXISTS extension_update_logs_device ON extension_update_logs(device_id, id DESC);

-- Ai đã làm gì. Tự xoá sau 180 ngày.
CREATE TABLE IF NOT EXISTS audit_logs (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, actor_id integer, actor_role text NOT NULL, actor_name text NOT NULL DEFAULT '', action text NOT NULL,
  target text NOT NULL DEFAULT '', code text, result text NOT NULL DEFAULT 'ok', created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS audit_logs_code ON audit_logs(code, id DESC);
