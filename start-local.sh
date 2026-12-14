#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if [ -f "$ROOT_DIR/.env" ]; then
  set -a
  # shellcheck disable=SC1091
  source "$ROOT_DIR/.env"
  set +a
fi

cleanup() {
  echo ""
  echo "正在關閉前後端服務..."
  kill 0 2>/dev/null || true
}
trap cleanup EXIT INT TERM

echo "▶ [1/2] 啟動 Spring Boot 3 REST API (http://localhost:8080 | Swagger: http://localhost:8080/swagger-ui.html)..."
(cd "$ROOT_DIR/backend" && mvn spring-boot:run) &

echo "▶ [2/2] 啟動 React Vite 熱更新前端 (http://localhost:5173)..."
(cd "$ROOT_DIR/frontend" && ([ -d node_modules ] || npm install) && npm run dev) &

wait
