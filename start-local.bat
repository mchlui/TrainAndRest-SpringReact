@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

echo ▶ [1/2] 正在新視窗啟動 Spring Boot 3 REST API (http://localhost:8080)...
start "TrainAndRest - Spring Boot API (:8080)" cmd /k "cd /d "%~dp0backend" && mvn spring-boot:run"

echo ▶ [2/2] 正在新視窗啟動 React Vite 前端 (http://localhost:5173)...
start "TrainAndRest - React Vite UI (:5173)" cmd /k "cd /d "%~dp0frontend" && (if not exist node_modules call npm install) && npm run dev"

echo.
echo ✓ 已同時啟動前後端！請稍候幾秒後打開瀏覽器：
echo   前端介面： http://localhost:5173
echo   Swagger ： http://localhost:8080/swagger-ui.html
pause
