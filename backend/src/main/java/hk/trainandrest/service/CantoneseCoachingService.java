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

    public CoachingDto generateCoaching(
            TimelineRowDto latestW,
            TimelineRowDto prevW,
            HrvSummaryDto hrvToday,
            SleepSummaryDto sleepToday,
            BodyBatteryDayDto bbToday,
            Integer stressToday,
            ActivityDto activity
    ) {
        int score = 70;
        List<BadgeDto> badges = new ArrayList<>();

        Double tsb = latestW != null ? latestW.tsb() : null;
        Double acwr = latestW != null ? latestW.acwr() : null;
        if (tsb != null) {
            if (tsb >= -10) {
                score += 6;
            } else if (tsb < -20) {
                score -= 10;
            } else if (tsb < -14) {
                score -= 5;
            }
        }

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
            score += 10;
            badges.add(new BadgeDto("HRV 處於平衡區", "good"));
        } else if ("UNBALANCED".equalsIgnoreCase(hrvStatus)) {
            score -= 6;
            String badgeTxt = "HRV 未平衡";
            if (balLow != null && hrvVal != null && hrvVal < balLow) {
                int diff = (int) Math.round(balLow - hrvVal);
                badgeTxt = "HRV 差 " + diff + " ms 返平衡區";
            }
            badges.add(new BadgeDto(badgeTxt, "warn"));
        } else if ("LOW".equalsIgnoreCase(hrvStatus) || "POOR".equalsIgnoreCase(hrvStatus)) {
            score -= 14;
            badges.add(new BadgeDto("HRV 偏低需休息", "bad"));
        }

        // Sleep assessment
        Double sleepScore = (sleepToday != null && sleepToday.score() != null)
                ? sleepToday.score().doubleValue()
                : (latestW != null ? latestW.sleepScore() : null);
        if (sleepScore != null && sleepScore > 0) {
            int sInt = (int) Math.round(sleepScore);
            if (sleepScore >= 80) {
                score += 8;
                badges.addFirst(new BadgeDto("睡眠高質 (" + sInt + "分)", "good"));
            } else if (sleepScore >= 65) {
                score += 2;
            } else {
                score -= 10;
                badges.addFirst(new BadgeDto("睡眠不足 (" + sInt + "分)", "warn"));
            }
        }

        // Body Battery & Stress
        Integer bbPeak = bbToday != null ? bbToday.max() : null;
        if (bbPeak != null) {
            if (bbPeak >= 85) {
                score += 4;
            } else if (bbPeak < 60) {
                score -= 8;
            }
        }
        if (stressToday != null && stressToday <= 25) {
            score += 2;
        }

        score = Math.max(25, Math.min(98, score));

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
        } else if (score >= 78) {
            parts.add("身體恢復訊號相當理想，今日可以按計劃進行正常有氧或中強度訓練！");
        } else {
            parts.add("身體仲消化緊近期訓練負荷，建議今日以 Z1–Z2 輕鬆活動或主動伸展為主");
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
                badges.size() > 3 ? badges.subList(0, 3) : badges,
                headline,
                trainingTips,
                recoveryTips,
                techniqueTips
        );
    }
}
