-- Chạy lại nhiều lần được. Không đụng tới bảng nào khác.
CREATE TABLE IF NOT EXISTS students (
  id text PRIMARY KEY, name text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS guardians (
  id text PRIMARY KEY, student_id text NOT NULL REFERENCES students(id), name text NOT NULL,
  channel text NOT NULL CHECK (channel IN ('zalo','sms','email')), contact text NOT NULL,
  verified_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS terms_versions (
  content_id text PRIMARY KEY, version text NOT NULL, content jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
-- Một lần xin xác nhận. Xin lại thì tạo dòng mới, dòng cũ giữ làm lịch sử.
CREATE TABLE IF NOT EXISTS consent_requests (
  id text PRIMARY KEY, seq bigint GENERATED ALWAYS AS IDENTITY,
  student_id text NOT NULL REFERENCES students(id), guardian_id text NOT NULL REFERENCES guardians(id),
  terms_version text NOT NULL, link_hash text UNIQUE NOT NULL, link_expires_at timestamptz NOT NULL,
  guardian_at timestamptz, student_at timestamptz, withdrawn_at timestamptz,
  valid_until timestamptz, created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS consent_requests_student ON consent_requests(student_id, seq DESC);
CREATE TABLE IF NOT EXISTS student_codes (
  code_hash text PRIMARY KEY, request_id text NOT NULL REFERENCES consent_requests(id),
  student_id text NOT NULL REFERENCES students(id), scope text[] NOT NULL,
  expires_at timestamptz NOT NULL, used_at timestamptz, voided_at timestamptz, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS student_devices (
  token_hash text PRIMARY KEY, request_id text NOT NULL REFERENCES consent_requests(id),
  student_id text NOT NULL REFERENCES students(id), created_at timestamptz NOT NULL DEFAULT now(), revoked_at timestamptz);
-- Bằng chứng: chỉ ghi thêm. Rút lại là một dòng mới, không sửa dòng cũ.
CREATE TABLE IF NOT EXISTS consent_records (
  id bigint PRIMARY KEY, request_id text NOT NULL REFERENCES consent_requests(id),
  student_id text NOT NULL REFERENCES students(id), guardian_id text NOT NULL REFERENCES guardians(id),
  purpose text NOT NULL, decision text NOT NULL CHECK (decision IN ('granted','refused','withdrawn')),
  actor text NOT NULL CHECK (actor IN ('guardian','student','teacher_for_guardian')),
  channel text NOT NULL, terms_version text NOT NULL, content_id text NOT NULL REFERENCES terms_versions(content_id),
  at timestamptz NOT NULL, prev_hash text NOT NULL, hash text NOT NULL);
CREATE INDEX IF NOT EXISTS consent_records_request ON consent_records(request_id);
CREATE OR REPLACE FUNCTION consent_no_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'Bang chung dong y chi duoc ghi them'; END $$;
DROP TRIGGER IF EXISTS consent_records_locked ON consent_records;
CREATE TRIGGER consent_records_locked BEFORE UPDATE OR DELETE OR TRUNCATE ON consent_records
  FOR EACH STATEMENT EXECUTE FUNCTION consent_no_change();
CREATE TABLE IF NOT EXISTS class_sessions (
  id text PRIMARY KEY, code text NOT NULL, started_at timestamptz NOT NULL DEFAULT now(), ended_at timestamptz,
  away_seconds int NOT NULL DEFAULT 30, paused boolean NOT NULL DEFAULT false);
CREATE UNIQUE INDEX IF NOT EXISTS class_sessions_open ON class_sessions(code) WHERE ended_at IS NULL;
CREATE TABLE IF NOT EXISTS evidence_images (
  id text PRIMARY KEY, student_id text NOT NULL REFERENCES students(id), request_id text NOT NULL REFERENCES consent_requests(id),
  session_id text NOT NULL REFERENCES class_sessions(id), at timestamptz NOT NULL DEFAULT now(),
  away_seconds int NOT NULL, jpeg bytea NOT NULL, expires_at timestamptz NOT NULL);
CREATE INDEX IF NOT EXISTS evidence_images_student ON evidence_images(student_id, at DESC);
CREATE TABLE IF NOT EXISTS capture_log (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, student_id text NOT NULL REFERENCES students(id),
  at timestamptz NOT NULL DEFAULT now(), result text NOT NULL, reason text NOT NULL);

-- 2.1: học sinh tự đăng ký qua link lớp, cô xác nhận thay cho bước nhập liên hệ phụ huynh.
ALTER TABLE students ADD COLUMN IF NOT EXISTS hidden_at timestamptz;
ALTER TABLE consent_requests ALTER COLUMN guardian_id DROP NOT NULL;
ALTER TABLE consent_records ALTER COLUMN guardian_id DROP NOT NULL;
ALTER TABLE consent_records DROP CONSTRAINT IF EXISTS consent_records_actor_check;
ALTER TABLE consent_records ADD CONSTRAINT consent_records_actor_check CHECK (actor IN ('guardian','student','teacher_for_guardian','teacher_attest'));
CREATE TABLE IF NOT EXISTS class_names (code text PRIMARY KEY, name text NOT NULL);
ALTER TABLE students ADD COLUMN IF NOT EXISTS avatar text;

-- 2.6: nhiều lớp học. Mỗi lớp một mã phòng Meet cố định; học sinh gắn vào lớp qua cột code.
CREATE TABLE IF NOT EXISTS classes (
  id text PRIMARY KEY, name text NOT NULL, grade text NOT NULL DEFAULT '', subject text NOT NULL DEFAULT '',
  room text NOT NULL DEFAULT '', meet_code text UNIQUE, color text NOT NULL DEFAULT 'pink',
  created_at timestamptz NOT NULL DEFAULT now());
ALTER TABLE students ADD COLUMN IF NOT EXISTS code text;
CREATE INDEX IF NOT EXISTS students_code ON students(code) WHERE hidden_at IS NULL;

-- Cài đặt chung (vd cờ bảo trì)
CREATE TABLE IF NOT EXISTS app_settings (key text PRIMARY KEY, value text);
