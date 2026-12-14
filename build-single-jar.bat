@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

echo ▶ [1/3] 打包 React TypeScript 前端靜態檔案...
cd /d "%~dp0frontend"
if not exist node_modules call npm install
call npm run build || exit /b 1

echo ▶ [2/3] 嵌入前端資源至 Spring Boot static 目錄...
set "STATIC_TARGET=%~dp0backend\src\main\resources\static"
if exist "%STATIC_TARGET%" rmdir /s /q "%STATIC_TARGET%"
mkdir "%STATIC_TARGET%"
xcopy /e /i /y "%~dp0frontend\dist\*" "%STATIC_TARGET%\" >nul

echo ▶ [3/3] 封裝成單一可執行 Full-Stack JAR...
cd /d "%~dp0backend"
call mvn -B clean package -DskipTests || exit /b 1

echo.
echo ✓ 打包完成！而家只需一條指令即可同時啟動前後端 (http://localhost:8080)：
echo   java -jar "%~dp0backend\target\trainandrest-api-1.0.0.jar"
pause
