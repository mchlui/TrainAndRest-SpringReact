package hk.trainandrest.service;

import hk.trainandrest.model.ApiDtos.ActivityDto;
import hk.trainandrest.model.ApiDtos.BadgeDto;
import hk.trainandrest.model.ApiDtos.BodyBatteryDayDto;
import hk.trainandrest.model.ApiDtos.CoachingDto;
import hk.trainandrest.model.ApiDtos.HrvSummaryDto;
import hk.trainandrest.model.ApiDtos.SleepSummaryDto;
import hk.trainandrest.model.ApiDtos.TimelineRowDto;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

@Service
public class CantoneseCoachingService {

    public record GarminTrainingReadiness(
            int score,
            String level,
            Integer recoveryTimeMins
    ) {
    }

    public CoachingDto generateCoaching(
            TimelineRowDto latestW,
            TimelineRowDto prevW,
            List<TimelineRowDto> timeline,
            HrvSummaryDto hrvToday,
            SleepSummaryDto sleepToday,
            BodyBatteryDayDto bbToday,
            Integer stressToday,
            ActivityDto activity,
            GarminTrainingReadiness nativeReadiness
    ) {
        List<BadgeDto> badges = new ArrayList<>();

        Double tsb = latestW != null ? latestW.tsb() : null;
        Double acwr = latestW != null ? latestW.acwr() : null;

        // HRV assessment
        Double hrvVal = (hrvToday != null && hrvToday.lastNightAvg() != null)
                ? hrvToday.lastNightAvg()
                : (latestW != null ? latestW.hrv() : null);
        Double balLow = hrvToday != null ? hrvToday.balancedLow() : null;
        Double balHigh = hrvToday != null ? hrvToday.balancedUpper() : null;
        String hrvStatus = hrvToday != null ? hrvToday.status() : null;

        boolean withinBand = hrvVal != null && balLow != null
                && hrvVal >= balLow && hrvVal <= (balHigh != null ? balHigh : 999.0);

        if ("BALANCED".equalsIgnoreCase(hrvStatus) || withinBand) {
            badges.add(new BadgeDto("HRV 處於平衡區", "good"));
        } else if ("UNBALANCED".equalsIgnoreCase(hrvStatus)) {
            String badgeTxt = "HRV 未平衡";
            if (balLow != null && hrvVal != null && hrvVal < balLow) {
                int diff = (int) Math.round(balLow - hrvVal);
                badgeTxt = "HRV 差 " + diff + " ms 返平衡區";
            }
            badges.add(new BadgeDto(badgeTxt, "warn"));
        } else if ("LOW".equalsIgnoreCase(hrvStatus) || "POOR".equalsIgnoreCase(hrvStatus)) {
            badges.add(new BadgeDto("HRV 偏低需休息", "bad"));
        }

        // Sleep assessment
        Double sleepScore = (sleepToday != null && sleepToday.score() != null)
                ? sleepToday.score().doubleValue()
                : (latestW != null ? latestW.sleepScore() : null);
        if (sleepScore != null && sleepScore > 0) {
            int sInt = (int) Math.round(sleepScore);
            if (sleepScore >= 80) {
                badges.addFirst(new BadgeDto("睡眠高質 (" + sInt + "分)", "good"));
            } else if (sleepScore < 65) {
                badges.addFirst(new BadgeDto("睡眠不足 (" + sInt + "分)", "warn"));
            }
        }

        // Readiness Score: prefer Garmin native Training Readiness; otherwise Garmin 6-factor model (1-100)
        int score;
        String readinessLevel;
        String readinessSource;
        if (nativeReadiness != null && nativeReadiness.score() >= 1 && nativeReadiness.score() <= 100) {
            score = nativeReadiness.score();
            readinessLevel = normalizeGarminLevel(nativeReadiness.level(), score);
            readinessSource = "garmin_native";
        } else {
            score = computeGarminSixFactorReadiness(
                    latestW, timeline, hrvVal, balLow, balHigh, hrvStatus, withinBand, sleepScore, bbToday, stressToday
            );
            readinessLevel = levelFromGarminScore(score);
            readinessSource = "garmin_model";
        }

        // Executive Cantonese Headline
        List<String> parts = new ArrayList<>();
        if (sleepScore != null && prevW != null && prevW.sleepScore() != null) {
            int deltaS = (int) Math.round(sleepScore - prevW.sleepScore());
            if (deltaS >= 10) {
                parts.add("尋晚睡眠質素大反彈（由 " + Math.round(prevW.sleepScore()) + " 升上 " + Math.round(sleepScore) + " 分）");
            } else {
                String hk = latestW != null && latestW.sleepHk() != null ? latestW.sleepHk() : "";
                parts.add("昨晚睡眠得分 " + Math.round(sleepScore) + " 分（" + hk + "）");
            }
        } else if (sleepScore != null) {
            parts.add("昨晚睡眠得分 " + Math.round(sleepScore) + " 分");
        }

        if (bbToday != null && bbToday.charged() != null) {
            parts.add("Body Battery 充咗 +" + bbToday.charged() + " 上到峰值 " + bbToday.max() + "（現餘 " + bbToday.latest() + "）");
        }

        if (tsb != null && acwr != null) {
            parts.add(String.format(Locale.US, "體能狀態 Form (TSB) 去到 %+.1f（負荷比 %.2f）", tsb, acwr));
        }

        if ("UNBALANCED".equalsIgnoreCase(hrvStatus) && balLow != null && hrvVal != null) {
            parts.add("不過 Garmin 顯示 HRV（" + Math.round(hrvVal) + " ms）仲係「未平衡」（個人平衡帶 "
                    + Math.round(balLow) + "–" + (balHigh != null ? Math.round(balHigh) : "—")
                    + " ms），今日最啱輕鬆有氧恢復或者唞多陣，唔好急住摧谷高強度");
        } else if (score >= 75) {
            parts.add("身體恢復訊號相當理想，今日可以按計劃進行正常有氧或中強度訓練！");
        } else if (score >= 50) {
            parts.add("身體仲消化緊近期訓練負荷，建議今日以 Z1–Z2 輕鬆有氧或中等強度為主");
        } else {
            parts.add("恢復未完全到位，建議今日以主動伸展或休息為主，避免硬谷高強度");
        }

        String headline;
        if (parts.size() > 3) {
            headline = String.join("，", parts.subList(0, 3)) + "。" + parts.get(3) + (parts.get(3).endsWith("！") ? "" : "。");
        } else {
            String joined = String.join("，", parts);
            headline = joined + (joined.endsWith("！") || joined.endsWith("。") ? "" : "。");
        }

        // 1. Training tips
        List<String> trainingTips = new ArrayList<>();
        if (latestW != null && tsb != null && acwr != null) {
            boolean fatigueDropping = prevW != null && prevW.atl() > latestW.atl();
            trainingTips.add(String.format(Locale.US,
                    "目前 CTL %.1f、ATL %.1f、TSB %+.1f（負荷比 %.2f），%s",
                    latestW.ctl(), latestW.atl(), tsb, acwr,
                    fatigueDropping ? "疲勞正穩步回落。" : "留意短期負荷累積。"));
        }
        if ("UNBALANCED".equalsIgnoreCase(hrvStatus) || "LOW".equalsIgnoreCase(hrvStatus) || "POOR".equalsIgnoreCase(hrvStatus)) {
            trainingTips.add("由於 HRV 未返平衡區，今日建議做 30–45 分鐘 Z1–Z2 輕鬆跑（心率 ≤138 bpm）或者直接休息。");
            long targetLow = balLow != null ? Math.round(balLow) : 60L;
            trainingTips.add("等聽朝 HRV 升返入個人平衡區（≥" + targetLow + " ms）先再安排節奏跑或間歇課表。");
        } else {
            trainingTips.add("恢復指標穩健，可以進行 45–60 分鐘有氧基礎跑，或按週計劃執行品質課。");
        }

        // 2. Recovery tips
        List<String> recoveryTips = new ArrayList<>();
        if (sleepToday != null) {
            recoveryTips.add("昨晚深層睡眠佔 " + sleepToday.deepPct() + "%（" + sleepToday.deepHk()
                    + "），REM 佔 " + sleepToday.remPct() + "%（" + sleepToday.remHk()
                    + "），夜醒 " + sleepToday.awakeCount() + " 次。");
            if (sleepToday.remPct() < 18.0 && sleepToday.startHm() != null) {
                recoveryTips.add("昨晚 " + sleepToday.startHm() + " 先入睡令後半夜 REM 偏少；今晚試下提早喺 23:30 前上床，補返足 REM 週期。");
            }
            if (sleepToday.recommendedNeedHk() != null) {
                recoveryTips.add("Garmin 今晚個人化睡眠建議為 " + sleepToday.recommendedNeedHk() + "。");
            }
        }
        if (latestW != null && latestW.rhr() != null) {
            recoveryTips.add("今日靜息心率 " + latestW.rhr() + " bpm，全天平均壓力 "
                    + (stressToday != null ? stressToday : "—") + "。");
        }

        // 3. Technique tips
        List<String> techniqueTips = new ArrayList<>();
        if (activity != null) {
            String zNote = activity.z1Z2Pct() != null
                    ? "，Z1–Z2 佔 " + activity.z1Z2Pct() + "%，有氧控制非常自律。"
                    : "。";
            techniqueTips.add("最近一課「" + activity.name() + "」（" + activity.distanceKm() + " km · 均速 "
                    + activity.pace() + "/km · 均心 " + (activity.avgHr() != null ? activity.avgHr() : "—") + " bpm）" + zNote);
            if (activity.waterMl() != null) {
                techniqueTips.add("該課氣溫 " + (activity.tempMin() != null ? activity.tempMin() : "—")
                        + "–" + (activity.tempMax() != null ? activity.tempMax() : "—")
                        + "°C，估計流汗 " + activity.waterMl() + " ml，記得補充足夠水份同電解質。");
            }
            if (activity.cadenceSpm() != null) {
                techniqueTips.add("跑姿平均步頻 " + activity.cadenceSpm() + " spm、觸地 "
                        + (activity.gctMs() != null ? activity.gctMs() : "—") + " ms、垂直比 "
                        + (activity.verticalRatioPct() != null ? activity.verticalRatioPct() : "—")
                        + "%，平路輕鬆跑可維持輕快細步頻以減輕下肢負荷。");
            }
        } else {
            techniqueTips.add("過去 24–48 小時未有新運動紀錄，正好讓肌肉同神經系統完全修復。");
        }

        return new CoachingDto(
                score,
                readinessLevel,
                readinessSource,
                badges.size() > 3 ? badges.subList(0, 3) : badges,
                headline,
                trainingTips,
                recoveryTips,
                techniqueTips
        );
    }

    /**
     * Garmin-aligned 6-factor Training Readiness model (1–100 scale):
     * 1. Last Night Sleep Score (25%)
     * 2. HRV Status & Baseline Position (20%)
     * 3. Acute Load / ACWR & Form TSB (20%)
     * 4. Sleep History over recent 3–7 days (15%)
     * 5. Stress History over recent 3 days (10%)
     * 6. Recovery Reserve / Body Battery Peak (10%)
     */
    private int computeGarminSixFactorReadiness(
            TimelineRowDto latestW,
            List<TimelineRowDto> timeline,
            Double hrvVal,
            Double balLow,
            Double balHigh,
            String hrvStatus,
            boolean withinBand,
            Double sleepScore,
            BodyBatteryDayDto bbToday,
            Integer stressToday
    ) {
        double weightedSum = 0.0;
        double totalWeight = 0.0;

        // 1. Last night sleep score (25%)
        if (sleepScore != null && sleepScore > 0) {
            weightedSum += clamp(sleepScore, 1, 100) * 0.25;
            totalWeight += 0.25;
        }

        // 2. HRV status & position within personal balanced band (20%)
        Double hrvFactor = null;
        if ("BALANCED".equalsIgnoreCase(hrvStatus) || withinBand) {
            if (hrvVal != null && balLow != null && balHigh != null && balHigh > balLow) {
                double ratio = clamp((hrvVal - balLow) / (balHigh - balLow), 0.0, 1.0);
                hrvFactor = 78.0 + ratio * 18.0; // 78–96 inside balanced band
            } else {
                hrvFactor = 86.0;
            }
        } else if ("UNBALANCED".equalsIgnoreCase(hrvStatus)) {
            hrvFactor = 48.0;
        } else if ("LOW".equalsIgnoreCase(hrvStatus)) {
            hrvFactor = 30.0;
        } else if ("POOR".equalsIgnoreCase(hrvStatus)) {
            hrvFactor = 18.0;
        }
        if (hrvFactor != null) {
            weightedSum += hrvFactor * 0.20;
            totalWeight += 0.20;
        }

        // 3. Acute Load (ACWR & TSB) (20%)
        if (latestW != null && (latestW.acwr() > 0 || latestW.ctl() > 0)) {
            double acwr = latestW.acwr();
            double tsb = latestW.tsb();
            double loadFactor;
            if (acwr <= 0) {
                loadFactor = 75.0;
            } else if (acwr >= 0.8 && acwr <= 1.2) {
                loadFactor = 90.0;
            } else if (acwr > 1.2 && acwr <= 1.35) {
                loadFactor = 72.0;
            } else if (acwr > 1.35 && acwr <= 1.5) {
                loadFactor = 52.0;
            } else if (acwr > 1.5) {
                loadFactor = 30.0;
            } else {
                // acwr < 0.8 (very fresh / low recent load)
                loadFactor = 84.0;
            }
            if (tsb < -20) loadFactor -= 18.0;
            else if (tsb < -12) loadFactor -= 8.0;
            else if (tsb >= 0 && tsb <= 12) loadFactor += 4.0;

            weightedSum += clamp(loadFactor, 10, 98) * 0.20;
            totalWeight += 0.20;
        }

        // 4. Sleep History over past 3–7 days (15%)
        List<Double> sleepHist = new ArrayList<>();
        if (timeline != null) {
            int start = Math.max(0, timeline.size() - 7);
            for (int i = start; i < timeline.size(); i++) {
                Double s = timeline.get(i).sleepScore();
                if (s != null && s > 0) sleepHist.add(s);
            }
        }
        if (!sleepHist.isEmpty()) {
            double avgSleep = sleepHist.stream().mapToDouble(Double::doubleValue).average().orElse(70.0);
            weightedSum += clamp(avgSleep, 1, 100) * 0.15;
            totalWeight += 0.15;
        }

        // 5. Stress History over recent 3 days (10%) — Garmin uses 3-day stress history
        List<Integer> stressHist = new ArrayList<>();
        if (timeline != null) {
            int start = Math.max(0, timeline.size() - 3);
            for (int i = start; i < timeline.size(); i++) {
                Integer st = timeline.get(i).stress();
                if (st != null && st > 0) stressHist.add(st);
            }
        }
        if (stressHist.isEmpty() && stressToday != null && stressToday > 0) {
            stressHist.add(stressToday);
        }
        if (!stressHist.isEmpty()) {
            double avgStress = stressHist.stream().mapToInt(Integer::intValue).average().orElse(25.0);
            // Lower waking stress -> higher readiness (stress 10 -> ~96, 25 -> ~80, 50 -> ~50, 75 -> ~20)
            double stressFactor = clamp(108.0 - avgStress * 1.15, 10.0, 98.0);
            weightedSum += stressFactor * 0.10;
            totalWeight += 0.10;
        }

        // 6. Recovery Reserve / Body Battery Peak (10%)
        Integer bbPeak = bbToday != null ? bbToday.max() : (latestW != null ? latestW.bbMax() : null);
        if (bbPeak != null && bbPeak > 0) {
            weightedSum += clamp(bbPeak, 5, 100) * 0.10;
            totalWeight += 0.10;
        }

        if (totalWeight <= 0.0) {
            return 70;
        }
        return (int) Math.round(clamp(weightedSum / totalWeight, 1.0, 100.0));
    }

    static String levelFromGarminScore(int score) {
        if (score >= 95) return "PRIME";
        if (score >= 75) return "HIGH";
        if (score >= 50) return "MODERATE";
        if (score >= 25) return "LOW";
        return "POOR";
    }

    private static String normalizeGarminLevel(String raw, int score) {
        if (raw == null || raw.isBlank()) {
            return levelFromGarminScore(score);
        }
        String u = raw.trim().toUpperCase(Locale.ROOT);
        if (u.equals("PRIME") || u.equals("HIGH") || u.equals("MODERATE") || u.equals("LOW") || u.equals("POOR")) {
            return u;
        }
        return levelFromGarminScore(score);
    }

    private static double clamp(double val, double min, double max) {
        return Math.max(min, Math.min(max, val));
    }
}
