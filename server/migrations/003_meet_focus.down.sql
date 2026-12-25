-- Gỡ MEET FOCUS: xoá các bảng và cột do 003_meet_focus.sql thêm vào. Dữ liệu của phần này sẽ MẤT, dữ liệu cũ giữ nguyên.
-- Chỉ chạy tay, sau khi đã sao lưu và đã quay máy chủ về bản code trước 3.0 (nếu không, máy chủ sẽ tự tạo lại lúc khởi động).
BEGIN;
DROP TABLE IF EXISTS audit_logs, extension_update_logs, extension_releases, uninstall_tokens, uninstall_requests, leave_requests, allowed_sites, focus_events, session_members, focus_policies, class_students;
ALTER TABLE student_devices DROP COLUMN IF EXISTS device_id;
DROP TABLE IF EXISTS extension_devices;
ALTER TABLE students DROP COLUMN IF EXISTS keep_hash;
ALTER TABLE class_sessions DROP CONSTRAINT IF EXISTS class_sessions_focus_ck, DROP COLUMN IF EXISTS ends_at, DROP COLUMN IF EXISTS focus, DROP COLUMN IF EXISTS focus_rev, DROP COLUMN IF EXISTS focus_cfg, DROP COLUMN IF EXISTS break_until;
ALTER TABLE classes DROP CONSTRAINT IF EXISTS classes_owner_fk, DROP COLUMN IF EXISTS owner_id;
COMMIT;
