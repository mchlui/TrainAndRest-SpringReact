#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
STATIC_TARGET="$ROOT_DIR/backend/src/main/resources/static"

echo "▶ [1/3] 打包 React TypeScript 前端靜態檔案..."
(cd "$ROOT_DIR/frontend" && ([ -d node_modules ] || npm install) && npm run build)

echo "▶ [2/3] 嵌入前端資源至 Spring Boot static 目錄..."
rm -rf "$STATIC_TARGET"
mkdir -p "$STATIC_TARGET"
cp -R "$ROOT_DIR/frontend/dist/." "$STATIC_TARGET/"

echo "▶ [3/3] 封裝成單一可執行 Full-Stack JAR..."
(cd "$ROOT_DIR/backend" && mvn -B clean package -DskipTests)

echo ""
echo "✓ 打包完成！而家只需一條指令即可同時啟動前後端 (Port 8080)："
echo "  java -jar \"$ROOT_DIR/backend/target/trainandrest-api-1.0.0.jar\""
