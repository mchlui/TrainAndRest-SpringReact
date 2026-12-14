# TrainAndRest — Spring Boot 3 RESTful API × React TypeScript 即時運動恢復平台

嚴格**只讀（Read-Only）**雙源運動與恢復分析系統，採用前後端分離架構重寫：
- **Backend**：`Java 21` + `Spring Boot 3.4` + `Maven`（標準 RESTful API + OpenAPI 3 / Swagger UI，純 Java 21 `record` 零 Lombok 依賴，任何 IDE 直接匯入即用）
- **Frontend**：`React 19` + `TypeScript` + `Vite` + 純 Vanilla CSS 運動數據設計系統

支援用家於瀏覽器本機安全儲存個人只讀 API Key（`localStorage` / `sessionStorage` BYOK），透過 Request Header 即時由 Spring Boot 後端拉取 **Intervals.icu** 與 **Garmin Connect Personal API** 雙源數據（徹底解決瀏覽器 Garmin CORS 限制，且後端對自攜 Key 請求**零落盤、零快取**）。

---

## RESTful API 端點一覽

啟動後端後可打開 **Swagger UI** 互動文件：`http://localhost:8080/swagger-ui.html`

| HTTP 方法 | 資源路徑 | 說明 |
| :--- | :--- | :--- |
| `GET` | `/api/v1/health` | 系統狀態、嚴格只讀安全鎖及伺服器預設 Key 狀態 |
| `GET` | `/api/v1/dashboard` | 儀表板完整雙源聚合資料（支援 `?refresh=true&anon=true`） |
| `GET` | `/api/v1/load/trends` | Intervals.icu 近三日體能負荷走勢（CTL / ATL / TSB / ACWR） |
| `GET` | `/api/v1/activities/latest` | 最新一次訓練拆解、心率區間、每公里分段、跑姿動態及雙源高程核對 |
| `GET` | `/api/v1/recovery` | 完整 Garmin 恢復資源（睡眠、HRV、Body Battery、全天壓力、體能年齡） |
| `GET` | `/api/v1/recovery/sleep` | 昨晚及前晚深／淺／REM 睡眠階段與建議睡眠時長 |
| `GET` | `/api/v1/recovery/hrv` | Garmin HRV 平衡狀態與個人基準區間 |
| `GET` | `/api/v1/recovery/body-battery` | 今日與尋日 Garmin Body Battery 電量時間序列與事件影響 |
| `GET` | `/api/v1/coaching/advice` | 廣東話動態準備度評分及三大範疇教練建議 |

### 支援嘅 BYOK Request Headers
- `X-Intervals-Api-Key`: 用家個人 Intervals.icu Developer API Key
- `X-Garmin-Api-Key`: 用家個人 Garmin Connect Personal API Key
- `X-Access-Token`: 若伺服器設定咗 `DASHBOARD_ACCESS_TOKEN` 時使用嘅通行碼

---

## 快速啟動指南

### 方式 1：本機前後端開發模式（適合喺 IDE 邊改邊試）

**1. 啟動 Spring Boot Backend（Port `8080`）**
```bash
cd backend
mvn spring-boot:run
```

**2. 啟動 React Vite Dev Server（Port `5173`，已內置 `/api` Proxy 轉發至 `8080`）**
```bash
cd frontend
npm install
npm run dev
```
> **一鍵雙開捷徑**：亦可以直接喺專案根目錄執行 `./start-local.sh`（macOS / Linux）或雙擊 `start-local.bat`（Windows），自動同時啟動後端（內置 `spring-boot-devtools` 儲存 Java 即自動重載）同 React Vite 熱更新前端！

打開瀏覽器：`http://localhost:5173`（撳右上角 **「API Key 設定」** 填入個人只讀 Key 即可即時顯示雙源數據）。

---

### 方式 2：打包成單一 JAR 免 Node 一鍵執行（最輕量 Local Deploy）

將 React 前端靜態資源直接嵌入 Spring Boot 打包成單一 `.jar`，之後唔使開 Node、唔使開 Docker，2 秒啟動成套系統：

```bash
# macOS / Linux
./build-single-jar.sh
java -jar backend/target/trainandrest-api-1.0.0.jar

# Windows：雙擊 build-single-jar.bat 後執行
java -jar backend\target\trainandrest-api-1.0.0.jar
```
打開瀏覽器：`http://localhost:8080`（同一個 Port 同時提供 React 前端介面、`/api/v1/*` REST API 同 `/swagger-ui.html`）。

---

### 方式 3：Docker Compose 一鍵容器啟動（免裝 Java / Node）

```bash
docker compose up -d --build
```
- React Web 介面：`http://localhost:3000`
- Spring Boot REST API & Swagger：`http://localhost:8080/swagger-ui.html`

---

## 專案目錄結構

```text
TrainAndRest-SpringReact/
├── backend/                                    # Spring Boot 3.4 + Java 21 (Maven)
│   ├── pom.xml                                 # Maven 設定（零 Lombok，純 Java 21 Record）
│   ├── Dockerfile
│   └── src/
│       ├── main/java/hk/trainandrest/
│       │   ├── TrainAndRestApplication.java
│       │   ├── config/                         # Properties、CORS、OpenAPI/Swagger 設定
│       │   ├── security/ReadOnlyHttpGuard.java # HTTP 傳輸層 100% 嚴格只讀安全鎖
│       │   ├── client/                         # Intervals.icu & Garmin Personal API 客戶端
│       │   ├── model/ApiDtos.java              # Java 21 Record DTOs
│       │   ├── service/                        # 雙源數據校準與廣東話教練分析引擎
│       │   └── controller/                     # RESTful Controllers & GlobalExceptionHandler
│       ├── main/resources/application.yml
│       └── test/java/hk/trainandrest/          # JUnit 5 + MockMvc 自動化測試
├── frontend/                                   # React 19 + TypeScript + Vite
│   ├── package.json
│   ├── vite.config.ts                          # Dev Server Proxy (/api -> localhost:8080)
│   ├── Dockerfile & nginx.conf
│   └── src/
│       ├── types/telemetry.ts                  # 與後端 1:1 對應嘅 TypeScript 型別
│       ├── api/client.ts                       # REST API Client & BYOK 本機儲存管理
│       ├── components/                         # 模組化 React 圖表及面板組件
│       ├── App.tsx
│       └── index.css                           # Vanilla CSS 深／淺色運動數據設計系統
└── docker-compose.yml
```
