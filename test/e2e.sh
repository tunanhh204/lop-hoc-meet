#!/bin/bash
# Thử trên Chrome thật trong màn hình ảo. Cần: Linux, Xvfb, openbox, xdotool, imagemagick, Chrome for Testing, Playwright, PostgreSQL trống.
# Dùng: TEST_PG=postgres://postgres@127.0.0.1:5544 npm run test:e2e        CHROME=... và PLAYWRIGHT=... để chỉ chỗ khác
# Thử trên trình duyệt khác cùng nhân: CHROME=/đường/dẫn/tới/brave. Chỉ chạy vài bộ: BO="e2e-keo e2e"
cd "$(dirname "$0")/.." || exit 1; : "${TEST_PG:?Thiếu TEST_PG (địa chỉ máy chủ PostgreSQL để thử, không kèm tên database)}"; node scripts/dong-goi.js || exit 1; bad=0
for f in ${BO:-e2e e2e-thi e2e-update e2e-24 e2e-keo e2e-edge}; do
  db="thu_$(echo $f | tr -d '-')"; psql "$TEST_PG/postgres" -qc "DROP DATABASE IF EXISTS $db WITH (FORCE)" -c "CREATE DATABASE $db" 2>/dev/null; d=:$((90 + RANDOM % 400)); log=$(mktemp); echo "== $f"
  setsid bash -c "Xvfb $d -screen 0 1280x800x24 >/dev/null 2>&1 & export DISPLAY=$d TEST_DATABASE_URL=$TEST_PG/$db; sleep 1; openbox >/dev/null 2>&1 & sleep .4; node --test --test-concurrency=1 test/$f.test.js" > "$log" 2>&1 < /dev/null & pid=$!
  for ((i = 0; i < 3000; i++)); do grep -q "^# fail" "$log" && break; kill -0 $pid 2>/dev/null || break; sleep .2; done; sleep .5; kill -TERM -$pid 2>/dev/null; sleep .5; kill -KILL -$pid 2>/dev/null
  grep -E "^(ok|not ok|# (pass|fail))" "$log"; grep -q "^# fail 0" "$log" || { bad=1; grep -A6 "^  error" "$log" | head -60; }; rm -f "$log"
done; exit $bad
