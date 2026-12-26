package hk.trainandrest.service;

import hk.trainandrest.client.GeminiApiClient;
import hk.trainandrest.config.DashboardProperties;
import hk.trainandrest.exception.UnauthorizedPasscodeException;
import hk.trainandrest.model.ApiDtos.*;
import org.springframework.stereotype.Service;

import java.util.List;

/**
 * Orchestrates context-aware Cantonese AI coaching chat backed by Google Gemini API.
 * Strictly supports browser BYOK (X-Gemini-Api-Key) without persisting or logging user keys.
 */
@Service
public class GeminiCoachService {

    private final DashboardProperties properties;
    private final DashboardFacadeService facadeService;
    private final GeminiApiClient geminiApiClient;

    public GeminiCoachService(
            DashboardProperties properties,
            DashboardFacadeService facadeService,
            GeminiApiClient geminiApiClient
    ) {
        this.properties = properties;
        this.facadeService = facadeService;
        this.geminiApiClient = geminiApiClient;
    }

    public CoachChatResponse askCoach(
            CoachChatRequest request,
            Boolean anonParam,
            String queryToken,
            String headerToken,
            String userIntervalsKey,
            String userGarminKey,
            String userGeminiKey
    ) {
        if (request == null || request.question() == null || request.question().isBlank()) {
            throw new IllegalArgumentException("請輸入你想問 AI 教練嘅問題。");
        }

        String byokGemini = userGeminiKey != null ? userGeminiKey.trim() : "";
        String serverGemini = properties.getGeminiApiKey();

        String resolvedKey;
        String keySource;
        if (!byokGemini.isEmpty()) {
            resolvedKey = byokGemini;
            keySource = "browser_local";
        } else if (!serverGemini.isEmpty()) {
            verifyServerPasscode(queryToken, headerToken);
            resolvedKey = serverGemini;
            keySource = "server_env";
        } else {
            throw new IllegalArgumentException(
                    "未設定 Gemini API Key，請點擊右上角「API Key 設定」填入你嘅 Google Gemini API Key（只會存於你個人瀏覽器）。"
            );
        }

        DashboardResponse snapshot = request.snapshot();
        if (snapshot == null) {
            try {
                snapshot = facadeService.resolveDashboard(
                        false, anonParam, queryToken, headerToken, userIntervalsKey, userGarminKey
                );
            } catch (Exception ignored) {
                // Allow chat to proceed even if telemetry keys are not configured yet
            }
        }

        String model = (request.model() != null && !request.model().isBlank())
                ? request.model().trim()
                : properties.getGeminiModel();

        String systemInstruction = buildSystemInstruction(snapshot);
        String reply = geminiApiClient.generateCoachReply(
                resolvedKey,
                model,
                systemInstruction,
                request.history(),
                request.question()
        );

        String contextDate = (snapshot != null && snapshot.meta() != null && snapshot.meta().window() != null)
                ? snapshot.meta().window().today()
                : null;

        return new CoachChatResponse(reply, model, keySource, contextDate);
    }

    private void verifyServerPasscode(String queryToken, String headerToken) {
        String expected = properties.getAccessToken();
        if (expected.isEmpty()) {
            return;
        }
        String provided = (headerToken != null && !headerToken.isBlank())
                ? headerToken.trim()
                : (queryToken != null ? queryToken.trim() : "");
        if (!expected.equals(provided)) {
            throw new UnauthorizedPasscodeException("需要有效存取通行碼 (DASHBOARD_ACCESS_TOKEN)");
        }
    }

    String buildSystemInstruction(DashboardResponse data) {
        StringBuilder sb = new StringBuilder();
        sb.append("你係一位專業、務實、貼地嘅香港耐力運動及恢復教練（熟悉長跑、Intervals.icu 訓練負荷模型 CTL/ATL/TSB/ACWR，以及 Garmin HRV、睡眠階段同 Body Battery 指標）。\n");
        sb.append("回覆規則：\n");
        sb.append("1. 一律使用自然地道嘅香港廣東話（繁體中文）作答，語氣親切清晰、重點分明，避免冗長廢話。\n");
        sb.append("2. 必須緊扣以下運動員嘅實時數據畀出具體建議，直接引用關鍵數字（例如 Form TSB、Fitness CTL、HRV、睡眠深睡／REM、Body Battery 等）。\n");
        sb.append("3. 優先保障運動員安全同避免過度訓練；若運動員提及急性傷患、胸痛或明顯不適，提醒尋求醫療專業意見。\n");
        sb.append("4. 回覆長度保持精煉實用（約 3–6 個重點或簡短段落）。\n\n");

        if (data == null) {
            sb.append("【目前狀態】尚未載入運動員嘅 Intervals.icu／Garmin 實時數據，請根據一般耐力訓練科學作答，並溫馨提示連接 API Key 以獲得個人化數據分析。\n");
            return sb.toString();
        }

        sb.append("=== 運動員實時數據快照 ===\n");
        if (data.meta() != null) {
            MetaDto m = data.meta();
            sb.append("- 日期窗口：").append(m.window() != null ? m.window().today() : "—")
                    .append("（時區 ").append(m.timezone()).append("）\n");
            sb.append("- 裝置：").append(m.device()).append("\n");
        }

        if (data.coaching() != null) {
            CoachingDto c = data.coaching();
            sb.append("- 系統準備度評分：").append(c.readinessScore()).append(" / 100\n");
            if (c.headline() != null && !c.headline().isBlank()) {
                sb.append("- 系統現況摘要：").append(c.headline()).append("\n");
            }
        }

        if (data.vitals() != null) {
            VitalsDto v = data.vitals();
            if (v.latest() != null) {
                TimelineRowDto l = v.latest();
                sb.append(String.format(
                        "- 今日訓練狀態：Form (TSB) %.1f｜Fitness (CTL) %.1f｜Fatigue (ATL) %.1f｜ACWR %.2f｜Ramp %.2f\n",
                        l.tsb(), l.ctl(), l.atl(), l.acwr(), l.rampRate()
                ));
            }
            sb.append("- 健康指標：VO2 Max=").append(valOrDash(v.vo2Max()))
                    .append("｜體能年齡=").append(valOrDash(v.fitnessAge()))
                    .append("｜今日壓力=").append(valOrDash(v.stressToday()))
                    .append("（尋日 ").append(valOrDash(v.stressYesterday())).append("）")
                    .append("｜RHR 7日均=").append(valOrDash(v.rhr7dAvg())).append(" bpm")
                    .append("｜睡眠血氧=").append(valOrDash(v.spo2SleepAvg())).append("%\n");
            if (v.runningPbs() != null && !v.runningPbs().isEmpty()) {
                List<String> pbParts = new java.util.ArrayList<>();
                for (RunningPbDto pb : v.runningPbs()) {
                    if (pb.seconds() != null && pb.seconds() > 0) {
                        pbParts.add(pb.label() + " " + pb.timeClock() + " (" + pb.pace() + "/km"
                                + (pb.date() != null ? ", " + pb.date() : "") + ")");
                    }
                }
                if (!pbParts.isEmpty()) {
                    sb.append("- 跑步個人最佳 PB：").append(String.join("｜", pbParts)).append("\n");
                }
            }
            if (v.triathlonPbs() != null && !v.triathlonPbs().isEmpty()) {
                for (TriathlonPbDto tpb : v.triathlonPbs()) {
                    if (tpb.seconds() != null && tpb.seconds() > 0) {
                        sb.append("- 三項鐵人 PB：").append(tpb.label()).append(" ").append(tpb.timeClock());
                        if (tpb.date() != null) sb.append("（").append(tpb.date()).append("）");
                        if (tpb.swim() != null && tpb.bike() != null && tpb.run() != null) {
                            sb.append("｜游 ").append(tpb.swim().timeClock())
                                    .append(" / 單車 ").append(tpb.bike().timeClock())
                                    .append(" / 跑 ").append(tpb.run().timeClock());
                        }
                        sb.append("\n");
                    }
                }
            }
        }

        if (data.hrv() != null && data.hrv().today() != null) {
            HrvSummaryDto h = data.hrv().today();
            sb.append("- Garmin HRV：昨晚均 ").append(valOrDash(h.lastNightAvg())).append(" ms")
                    .append("｜狀態 ").append(h.status())
                    .append("｜7日均 ").append(valOrDash(h.weeklyAvg())).append(" ms")
                    .append("｜平衡區 ").append(valOrDash(h.balancedLow())).append("–").append(valOrDash(h.balancedUpper())).append(" ms")
                    .append("｜5分峰 ").append(valOrDash(h.fiveMinHigh())).append(" ms\n");
        }

        if (data.sleep() != null && data.sleep().today() != null) {
            SleepSummaryDto s = data.sleep().today();
            sb.append("- 昨晚睡眠：").append(valOrDash(s.score())).append(" 分｜").append(s.durationHk())
                    .append("（").append(valOrDash(s.startHm())).append("–").append(valOrDash(s.endHm())).append("）")
                    .append("｜深睡 ").append(s.deepPct()).append("%（").append(s.deepHk()).append("）")
                    .append("｜淺睡 ").append(s.lightPct()).append("%")
                    .append("｜REM ").append(s.remPct()).append("%（").append(s.remHk()).append("）")
                    .append("｜夜醒 ").append(s.awakeCount()).append(" 次")
                    .append("｜今晚建議睡足 ").append(valOrDash(s.recommendedNeedHk())).append("\n");
        }

        if (data.bodyBattery() != null && data.bodyBattery().today() != null) {
            BodyBatteryDayDto bb = data.bodyBattery().today();
            sb.append("- 今日 Body Battery：峰值 ").append(valOrDash(bb.max()))
                    .append(" → 尚餘 ").append(valOrDash(bb.latest()))
                    .append("｜充電 +").append(valOrDash(bb.charged()))
                    .append("｜消耗 -").append(valOrDash(bb.drained())).append("\n");
        }

        List<TimelineRowDto> rows = data.timeline();
        if (rows != null && !rows.isEmpty()) {
            sb.append("- 近 7 日變化（日期 | CTL/ATL/TSB | HRV | 睡眠 | BB | 壓力 | RHR）：\n");
            int start = Math.max(0, rows.size() - 7);
            for (int i = start; i < rows.size(); i++) {
                TimelineRowDto r = rows.get(i);
                sb.append("  ").append(r.date())
                        .append(" | ").append(r.ctl()).append("/").append(r.atl()).append("/").append(r.tsb())
                        .append(" | HRV ").append(valOrDash(r.hrv()))
                        .append(" | 睡 ").append(r.sleepHk()).append("(").append(valOrDash(r.sleepScore())).append("分)")
                        .append(" | BB ").append(valOrDash(r.bbMax())).append("→").append(valOrDash(r.bbLatest()))
                        .append(" | 壓 ").append(valOrDash(r.stress()))
                        .append(" | RHR ").append(valOrDash(r.rhr()))
                        .append("\n");
            }
        }

        if (data.activity() != null) {
            ActivityDto a = data.activity();
            sb.append("- 最近一課訓練：").append(a.name())
                    .append("（").append(a.startLocal()).append("）")
                    .append("｜").append(a.distanceKm()).append(" km｜").append(a.durationClock())
                    .append("｜均速 ").append(a.pace()).append("/km")
                    .append("｜均心 ").append(valOrDash(a.avgHr())).append("/最高 ").append(valOrDash(a.maxHr())).append(" bpm")
                    .append("｜Load ").append(valOrDash(a.icuLoad()))
                    .append("｜有氧TE ").append(valOrDash(a.aerobicTe()))
                    .append("/無氧TE ").append(valOrDash(a.anaerobicTe()))
                    .append("｜Z1-Z2 ").append(valOrDash(a.z1Z2Pct())).append("%")
                    .append("｜爬升 +").append(valOrDash(a.elevGainM())).append("m\n");
        }

        return sb.toString();
    }

    private static String valOrDash(Object v) {
        return v != null ? String.valueOf(v) : "—";
    }
}
