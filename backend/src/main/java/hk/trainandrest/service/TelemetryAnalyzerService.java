package hk.trainandrest.service;

import com.fasterxml.jackson.databind.JsonNode;
import hk.trainandrest.client.GarminApiClient.GarminRawBundle;
import hk.trainandrest.client.IntervalsApiClient;
import hk.trainandrest.client.IntervalsApiClient.IntervalsRawBundle;
import hk.trainandrest.model.ApiDtos.*;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

@Service
public class TelemetryAnalyzerService {

    private static final DateTimeFormatter TS_FMT = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");
    private static final DateTimeFormatter SHORT_TS_FMT = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm");
    private static final DateTimeFormatter HM_FMT = DateTimeFormatter.ofPattern("HH:mm");
    private static final String[] ZONE_NAMES = {"Z1 恢復", "Z2 有氧", "Z3 節奏", "Z4 閾值", "Z5 無氧"};

    private final CantoneseCoachingService coachingService;

    public TelemetryAnalyzerService(CantoneseCoachingService coachingService) {
        this.coachingService = coachingService;
    }

    public static String fmtPace(Double mps) {
        if (mps == null || mps <= 0.1) {
            return "—";
        }
        double sec = 1000.0 / mps;
        int mins = (int) (sec / 60);
        int secs = (int) Math.round(sec % 60);
        if (secs == 60) {
            mins += 1;
            secs = 0;
        }
        return String.format("%d:%02d", mins, secs);
    }

    public static String fmtDurationClock(Double seconds) {
        if (seconds == null || seconds <= 0) {
            return "0:00";
        }
        int total = (int) Math.round(seconds);
        int hrs = total / 3600;
        int mins = (total % 3600) / 60;
        int secs = total % 60;
        if (hrs > 0) {
            return String.format("%d:%02d:%02d", hrs, mins, secs);
        }
        return String.format("%02d:%02d", mins, secs);
    }

    public static String fmtDurationHk(Number seconds) {
        if (seconds == null || seconds.doubleValue() <= 0) {
            return "—";
        }
        int total = (int) Math.round(seconds.doubleValue());
        int hrs = total / 3600;
        int mins = (total % 3600) / 60;
        if (hrs > 0) {
            return String.format("%d小時%02d分", hrs, mins);
        }
        return String.format("%d分鐘", mins);
    }

    public DashboardResponse buildDashboardPayload(
            IntervalsRawBundle ivRaw,
            GarminRawBundle gmRaw,
            boolean anonymous,
            boolean fromCache,
            String keySource
    ) {
        ZoneId tz = IntervalsApiClient.resolveZone(ivRaw.timezone());
        ZonedDateTime nowLocal = ZonedDateTime.now(tz);
        String todayStr = (ivRaw.today() != null && !ivRaw.today().isBlank())
                ? ivRaw.today()
                : nowLocal.toLocalDate().toString();
        String yestStr = (ivRaw.yesterday() != null && !ivRaw.yesterday().isBlank())
                ? ivRaw.yesterday()
                : nowLocal.toLocalDate().minusDays(1).toString();

        boolean garminOk = gmRaw != null && gmRaw.ok();
        boolean intervalsOk = ivRaw.ok();

        Map<String, JsonNode> dsMap = garminOk ? extractDailySummariesMap(gmRaw.get("daily_summaries")) : Map.of();
        Map<String, BodyBatteryDayDto> bbMap = garminOk ? normalizeBodyBattery(gmRaw.get("body_battery"), tz) : Map.of();
        SleepSummaryDto sleepToday = garminOk ? normalizeSleep(gmRaw.get("sleep_today"), tz) : null;
        SleepSummaryDto sleepYest = garminOk ? normalizeSleep(gmRaw.get("sleep_yesterday"), tz) : null;
        HrvSummaryDto hrvToday = garminOk ? normalizeHrv(gmRaw.get("hrv_today")) : null;
        HrvSummaryDto hrvYest = garminOk ? normalizeHrv(gmRaw.get("hrv_yesterday")) : null;

        // 7-day wellness timeline
        List<JsonNode> sortedWellness = new ArrayList<>(ivRaw.wellness() != null ? ivRaw.wellness() : List.of());
        sortedWellness.sort(Comparator.comparing(n -> n.path("id").asText("")));

        List<TimelineRowDto> wellnessRows = new ArrayList<>();
        for (JsonNode w : sortedWellness) {
            String dStr = w.path("id").asText("");
            if (dStr.isEmpty()) continue;

            double ctl = round1(w.path("ctl").asDouble(0.0));
            double atl = round1(w.path("atl").asDouble(0.0));
            double tsb = round1(ctl - atl);
            double acwr = ctl > 0 ? round2(atl / ctl) : 0.0;
            double ramp = round2(w.path("rampRate").asDouble(0.0));

            JsonNode ds = dsMap.get(dStr);
            BodyBatteryDayDto bb = bbMap.get(dStr);
            Double hrvFallback = dStr.equals(todayStr)
                    ? (hrvToday != null ? hrvToday.lastNightAvg() : null)
                    : (dStr.equals(yestStr) && hrvYest != null ? hrvYest.lastNightAvg() : null);
            SleepSummaryDto sleepFallback = dStr.equals(todayStr)
                    ? sleepToday
                    : (dStr.equals(yestStr) ? sleepYest : null);

            Integer stressVal = numInt(ds, "stress", "avgLevel");
            Double spo2Val = numDouble(ds, "pulseOx", "avgValue");
            Double spo2Min = numDouble(ds, "pulseOx", "minValue");
            Double spo2SleepVal = firstNonNull(
                    sleepFallback != null ? sleepFallback.avgSpo2() : null,
                    numDouble(w, "spO2")
            );
            Integer stepsVal = firstNonNull(numInt(ds, "movement", "steps", "value"), numInt(w, "steps"));
            Integer floorsVal = firstNonNull(numInt(ds, "movement", "floorsAscended", "value"), numInt(w, "floorsClimbed"));
            Integer rhrVal = firstNonNull(numInt(w, "restingHR"), numInt(ds, "heartRate", "restingValue"));
            Integer sleepSecs = firstNonNull(
                    numInt(w, "sleepSecs"),
                    sleepFallback != null ? sleepFallback.sleepSeconds() : null
            );
            Double sleepScoreVal = firstNonNull(
                    numDouble(w, "sleepScore"),
                    (sleepFallback != null && sleepFallback.score() != null)
                            ? sleepFallback.score().doubleValue()
                            : null
            );

            wellnessRows.add(new TimelineRowDto(
                    dStr,
                    dStr.length() >= 10 ? dStr.substring(5).replace("-", "/") : dStr,
                    ctl,
                    atl,
                    tsb,
                    acwr,
                    ramp,
                    firstNonNull(numDouble(w, "hrv"), hrvFallback),
                    rhrVal,
                    sleepSecs,
                    fmtDurationHk(sleepSecs),
                    sleepScoreVal,
                    stepsVal,
                    floorsVal,
                    numDouble(w, "vo2max"),
                    stressVal,
                    spo2Val,
                    spo2Min,
                    spo2SleepVal,
                    firstNonNull(bb != null ? bb.max() : null, numInt(ds, "bodyBattery", "maxValue")),
                    firstNonNull(bb != null ? bb.latest() : null, numInt(ds, "bodyBattery", "latestValue")),
                    firstNonNull(bb != null ? bb.charged() : null, numInt(ds, "bodyBattery", "chargedValue")),
                    firstNonNull(bb != null ? bb.drained() : null, numInt(ds, "bodyBattery", "drainedValue"))
            ));
        }

        if (wellnessRows.isEmpty() && (!dsMap.isEmpty() || !bbMap.isEmpty())) {
            Set<String> allDates = new TreeSet<>();
            allDates.addAll(dsMap.keySet());
            allDates.addAll(bbMap.keySet());
            for (String dStr : allDates) {
                JsonNode ds = dsMap.get(dStr);
                BodyBatteryDayDto bb = bbMap.get(dStr);
                Double hrvFallback = dStr.equals(todayStr)
                        ? (hrvToday != null ? hrvToday.lastNightAvg() : null)
                        : (dStr.equals(yestStr) && hrvYest != null ? hrvYest.lastNightAvg() : null);
                SleepSummaryDto sleepFallback = dStr.equals(todayStr)
                        ? sleepToday
                        : (dStr.equals(yestStr) ? sleepYest : null);
                Integer sleepSecs = sleepFallback != null ? sleepFallback.sleepSeconds() : null;
                Double sleepScoreVal = (sleepFallback != null && sleepFallback.score() != null)
                        ? sleepFallback.score().doubleValue()
                        : null;
                wellnessRows.add(new TimelineRowDto(
                        dStr,
                        dStr.length() >= 10 ? dStr.substring(5).replace("-", "/") : dStr,
                        0.0, 0.0, 0.0, 0.0, 0.0,
                        hrvFallback,
                        numInt(ds, "heartRate", "restingValue"),
                        sleepSecs, fmtDurationHk(sleepSecs), sleepScoreVal,
                        numInt(ds, "movement", "steps", "value"),
                        numInt(ds, "movement", "floorsAscended", "value"),
                        null,
                        numInt(ds, "stress", "avgLevel"),
                        numDouble(ds, "pulseOx", "avgValue"),
                        numDouble(ds, "pulseOx", "minValue"),
                        sleepFallback != null ? sleepFallback.avgSpo2() : null,
                        firstNonNull(bb != null ? bb.max() : null, numInt(ds, "bodyBattery", "maxValue")),
                        firstNonNull(bb != null ? bb.latest() : null, numInt(ds, "bodyBattery", "latestValue")),
                        firstNonNull(bb != null ? bb.charged() : null, numInt(ds, "bodyBattery", "chargedValue")),
                        firstNonNull(bb != null ? bb.drained() : null, numInt(ds, "bodyBattery", "drainedValue"))
                ));
            }
        }

        TimelineRowDto latestW = wellnessRows.isEmpty() ? null : wellnessRows.getLast();
        TimelineRowDto prevW = wellnessRows.size() >= 2 ? wellnessRows.get(wellnessRows.size() - 2) : null;

        // VO2 Max & Fitness Age
        Double vo2Precise = null;
        JsonNode vo2Raw = garminOk ? gmRaw.get("vo2_max") : null;
        if (vo2Raw != null && vo2Raw.isArray() && !vo2Raw.isEmpty()) {
            JsonNode gen = vo2Raw.get(vo2Raw.size() - 1).path("generic");
            vo2Precise = firstNonNull(numDouble(gen, "vo2MaxPreciseValue"), numDouble(gen, "vo2MaxValue"));
        }
        if (vo2Precise == null) {
            for (int i = wellnessRows.size() - 1; i >= 0; i--) {
                if (wellnessRows.get(i).vo2max() != null) {
                    vo2Precise = wellnessRows.get(i).vo2max();
                    break;
                }
            }
        }

        JsonNode fitAgeRaw = garminOk ? gmRaw.get("fitness_age") : null;
        Double fitnessAge = numDouble(fitAgeRaw, "fitnessAge") != null
                ? round1(numDouble(fitAgeRaw, "fitnessAge"))
                : null;
        Integer rawChronoAge = numInt(fitAgeRaw, "chronologicalAge");
        Integer chronoAge = !anonymous ? rawChronoAge : null;

        String rawGender = "";
        if (ivRaw.profile() != null && ivRaw.profile().hasNonNull("sex")) {
            rawGender = ivRaw.profile().get("sex").asText("");
        } else if (fitAgeRaw != null && fitAgeRaw.hasNonNull("gender")) {
            rawGender = fitAgeRaw.get("gender").asText("");
        }
        Vo2MaxRankDto vo2Rank = computeGarminVo2Rank(vo2Precise, rawChronoAge, rawGender, anonymous);

        JsonNode dsToday = dsMap.get(todayStr);
        String rawSync = dsToday != null
                ? dsToday.path("wellnessChronology").path("endTimestampLocal").asText("")
                : "";
        String lastSyncLocal = rawSync.length() >= 16
                ? rawSync.substring(0, 16).replace("T", " ")
                : nowLocal.format(SHORT_TS_FMT);

        // Activity normalization
        JsonNode ivPrimary = (ivRaw.activities() != null && !ivRaw.activities().isEmpty())
                ? ivRaw.activities().getFirst()
                : null;
        List<JsonNode> gActs = new ArrayList<>();
        if (garminOk && gmRaw.get("activities") != null && gmRaw.get("activities").isArray()) {
            gmRaw.get("activities").forEach(gActs::add);
        }

        ActivityDto primaryActivity = normalizeActivity(ivPrimary, gActs);
        if (anonymous && primaryActivity != null) {
            primaryActivity = primaryActivity.withRedactedName();
        }

        BodyBatteryDayDto bbToday = bbMap.get(todayStr);
        BodyBatteryDayDto bbYest = bbMap.get(yestStr);
        Integer stressToday = latestW != null ? latestW.stress() : null;
        Double restPropRaw = numDouble(dsToday, "stress", "restProportion");
        Integer restProp = (restPropRaw != null && restPropRaw > 0)
                ? (int) Math.round(restPropRaw * 100.0)
                : null;

        CantoneseCoachingService.GarminTrainingReadiness nativeReadiness = garminOk
                ? extractGarminTrainingReadiness(gmRaw.get("training_readiness"))
                : null;

        CoachingDto coaching = coachingService.generateCoaching(
                latestW, prevW, wellnessRows, hrvToday, sleepToday, bbToday, stressToday, primaryActivity, nativeReadiness
        );

        String profileName = (ivRaw.profile() != null && ivRaw.profile().hasNonNull("name"))
                ? ivRaw.profile().get("name").asText("Athlete")
                : "Athlete";
        String athleteName = anonymous ? "運動員（匿名分享）" : profileName;
        String deviceName = (primaryActivity != null && primaryActivity.device() != null)
                ? primaryActivity.device()
                : "Garmin Watch";

        Integer rhr7dAvg = garminOk ? numInt(gmRaw.get("heart_rate_today"), "lastSevenDaysAvgRestingHeartRate") : null;
        Double spo2SleepAvg = firstNonNull(
                sleepToday != null ? sleepToday.avgSpo2() : null,
                latestW != null ? latestW.spo2Avg() : null
        );
        Double spo2SleepMin = firstNonNull(
                sleepToday != null ? sleepToday.lowestSpo2() : null,
                latestW != null ? latestW.spo2Min() : null
        );

        MetaDto meta = new MetaDto(
                nowLocal.format(TS_FMT),
                lastSyncLocal,
                tz.getId(),
                new WindowDto(yestStr, todayStr),
                athleteName,
                deviceName,
                anonymous,
                true,
                fromCache,
                keySource,
                new SourcesDto(
                        new SourceStatusDto(intervalsOk, ivRaw.error()),
                        new SourceStatusDto(garminOk, gmRaw != null ? gmRaw.error() : "未設定 GARMIN_PERSONAL_API_KEY")
                )
        );

        VitalsDto vitals = new VitalsDto(
                latestW,
                prevW,
                vo2Precise,
                vo2Rank,
                fitnessAge,
                chronoAge,
                stressToday,
                prevW != null ? prevW.stress() : null,
                restProp,
                rhr7dAvg,
                spo2SleepAvg,
                spo2SleepMin
        );

        return new DashboardResponse(
                meta,
                coaching,
                vitals,
                wellnessRows,
                new DayPairDto<>(hrvToday, hrvYest),
                new DayPairDto<>(sleepToday, sleepYest),
                new DayPairDto<>(bbToday, bbYest),
                primaryActivity
        );
    }

    /**
     * Computes Garmin Connect / Cooper Institute VO2 Max 5-tier classification & gauge position (0–100)
     * across 5 equal-width visual arcs: Poor (0-20), Fair (20-40), Good (40-60), Excellent (60-80), Superior (80-100).
     */
    static Vo2MaxRankDto computeGarminVo2Rank(
            Double vo2Max,
            Integer chronologicalAge,
            String rawGender,
            boolean anonymous
    ) {
        if (vo2Max == null || vo2Max <= 0) {
            return null;
        }
        boolean isFemale = rawGender != null
                && (rawGender.trim().equalsIgnoreCase("F") || rawGender.trim().equalsIgnoreCase("FEMALE"));
        String gender = isFemale ? "F" : "M";
        int age = (chronologicalAge != null && chronologicalAge >= 15 && chronologicalAge <= 95)
                ? chronologicalAge
                : 35;

        // Cooper Institute / Garmin minimum thresholds: {fairMin, goodMin, excellentMin, superiorMin}
        double[] th;
        String ageGroup;
        if (age < 30) {
            th = isFemale ? new double[]{36.1, 39.5, 43.9, 49.6} : new double[]{41.7, 45.4, 51.1, 55.4};
            ageGroup = "20–29歲";
        } else if (age < 40) {
            th = isFemale ? new double[]{34.4, 37.8, 42.4, 47.4} : new double[]{40.5, 44.0, 48.3, 54.0};
            ageGroup = "30–39歲";
        } else if (age < 50) {
            th = isFemale ? new double[]{33.0, 36.3, 39.7, 45.3} : new double[]{38.5, 42.4, 46.4, 52.5};
            ageGroup = "40–49歲";
        } else if (age < 60) {
            th = isFemale ? new double[]{30.1, 33.0, 36.7, 41.1} : new double[]{35.6, 39.2, 43.4, 48.9};
            ageGroup = "50–59歲";
        } else if (age < 70) {
            th = isFemale ? new double[]{27.5, 30.0, 33.0, 37.8} : new double[]{32.3, 35.5, 39.5, 45.7};
            ageGroup = "60–69歲";
        } else {
            th = isFemale ? new double[]{25.9, 28.1, 30.9, 36.7} : new double[]{29.4, 32.3, 36.7, 42.1};
            ageGroup = "70歲以上";
        }

        double fairMin = th[0];
        double goodMin = th[1];
        double excMin = th[2];
        double supMin = th[3];

        String level;
        String levelZh;
        String pctLabel;
        double gaugePct;

        if (vo2Max >= supMin) {
            level = "SUPERIOR";
            levelZh = "優越";
            pctLabel = "位列同年齡同性別前 5%";
            double frac = Math.min(1.0, (vo2Max - supMin) / 8.0);
            gaugePct = 80.0 + frac * 18.0;
        } else if (vo2Max >= excMin) {
            level = "EXCELLENT";
            levelZh = "優秀";
            pctLabel = "位列同年齡同性別前 20%";
            double frac = (vo2Max - excMin) / Math.max(0.1, supMin - excMin);
            gaugePct = 60.0 + frac * 20.0;
        } else if (vo2Max >= goodMin) {
            level = "GOOD";
            levelZh = "良好";
            pctLabel = "位列同年齡同性別前 40%";
            double frac = (vo2Max - goodMin) / Math.max(0.1, excMin - goodMin);
            gaugePct = 40.0 + frac * 20.0;
        } else if (vo2Max >= fairMin) {
            level = "FAIR";
            levelZh = "一般";
            pctLabel = "位列同年齡同性別前 60%";
            double frac = (vo2Max - fairMin) / Math.max(0.1, goodMin - fairMin);
            gaugePct = 20.0 + frac * 20.0;
        } else {
            level = "POOR";
            levelZh = "差";
            pctLabel = "位於同年齡同性別後 40%";
            double floor = Math.max(18.0, fairMin - 8.0);
            double frac = Math.max(0.0, (vo2Max - floor) / Math.max(0.1, fairMin - floor));
            gaugePct = 2.0 + frac * 18.0;
        }

        return new Vo2MaxRankDto(
                round1(vo2Max),
                level,
                levelZh,
                pctLabel,
                anonymous ? null : ageGroup,
                anonymous ? null : gender,
                fairMin,
                goodMin,
                excMin,
                supMin,
                round1(Math.max(2.0, Math.min(98.0, gaugePct)))
        );
    }

    private CantoneseCoachingService.GarminTrainingReadiness extractGarminTrainingReadiness(JsonNode raw) {
        if (raw == null || raw.isNull()) return null;
        JsonNode target = null;
        if (raw.isArray()) {
            for (JsonNode item : raw) {
                if (item != null && item.isObject() && numInt(item, "score") != null) {
                    target = item;
                }
            }
        } else if (raw.isObject() && numInt(raw, "score") != null) {
            target = raw;
        }
        if (target == null) return null;
        Integer score = numInt(target, "score");
        if (score == null || score < 1 || score > 100) return null;
        String level = target.path("level").asText("");
        Integer recoveryTimeMins = numInt(target, "recoveryTime");
        return new CantoneseCoachingService.GarminTrainingReadiness(score, level, recoveryTimeMins);
    }

    private Map<String, JsonNode> extractDailySummariesMap(JsonNode raw) {
        if (raw == null) return Map.of();
        JsonNode arr = raw.isArray() ? raw : raw.get("data");
        if (arr == null || !arr.isArray()) return Map.of();
        Map<String, JsonNode> out = new LinkedHashMap<>();
        for (JsonNode item : arr) {
            String date = item.path("calendarDate").asText("");
            if (!date.isEmpty()) {
                out.put(date, item);
            }
        }
        return out;
    }

    private SleepSummaryDto normalizeSleep(JsonNode raw, ZoneId tz) {
        if (raw == null || !raw.isObject()) return null;
        JsonNode dto = raw.has("dailySleepDTO") && raw.get("dailySleepDTO").isObject()
                ? raw.get("dailySleepDTO")
                : raw;
        Integer sleepSecs = numInt(dto, "sleepTimeSeconds");
        if (sleepSecs == null || sleepSecs <= 0) return null;

        Integer overall = numInt(dto, "sleepScores", "overall", "value");
        String qualifier = dto.path("sleepScores").path("overall").path("qualifierKey").asText(null);

        int deepS = Optional.ofNullable(numInt(dto, "deepSleepSeconds")).orElse(0);
        int lightS = Optional.ofNullable(numInt(dto, "lightSleepSeconds")).orElse(0);
        int remS = Optional.ofNullable(numInt(dto, "remSleepSeconds")).orElse(0);
        int awakeS = Optional.ofNullable(numInt(dto, "awakeSleepSeconds")).orElse(0);
        int denom = Math.max(1, deepS + lightS + remS + awakeS);

        String startHm = fmtEpochMs(dto.get("sleepStartTimestampGMT"), tz);
        String endHm = fmtEpochMs(dto.get("sleepEndTimestampGMT"), tz);

        JsonNode nextNeed = dto.has("nextSleepNeed") ? dto.get("nextSleepNeed") : dto.get("sleepNeed");
        Integer needMins = numInt(nextNeed, "actual");
        Integer baselineMins = numInt(nextNeed, "baseline");

        return new SleepSummaryDto(
                dto.path("calendarDate").asText(null),
                sleepSecs,
                fmtDurationHk(sleepSecs),
                overall,
                qualifier,
                deepS,
                lightS,
                remS,
                awakeS,
                fmtDurationHk(deepS),
                fmtDurationHk(lightS),
                fmtDurationHk(remS),
                awakeS >= 60 ? fmtDurationHk(awakeS) : "0分",
                round1(deepS * 100.0 / denom),
                round1(lightS * 100.0 / denom),
                round1(remS * 100.0 / denom),
                round1(awakeS * 100.0 / denom),
                Optional.ofNullable(numInt(dto, "awakeCount")).orElse(0),
                numDouble(dto, "avgSleepStress"),
                numDouble(dto, "avgHeartRate"),
                numDouble(dto, "averageSpO2Value"),
                numDouble(dto, "lowestSpO2Value"),
                numDouble(dto, "averageRespirationValue"),
                startHm,
                endHm,
                needMins != null ? fmtDurationHk(needMins * 60) : null,
                baselineMins != null ? fmtDurationHk(baselineMins * 60) : null,
                needMins
        );
    }

    private HrvSummaryDto normalizeHrv(JsonNode raw) {
        if (raw == null || !raw.isObject()) return null;
        JsonNode summary = raw.has("hrvSummary") && raw.get("hrvSummary").isObject()
                ? raw.get("hrvSummary")
                : raw;
        Double lastNight = numDouble(summary, "lastNightAvg");
        if (lastNight == null) return null;

        JsonNode baseline = summary.get("baseline");
        int readingsCount = raw.has("hrvReadings") && raw.get("hrvReadings").isArray()
                ? raw.get("hrvReadings").size()
                : 0;

        return new HrvSummaryDto(
                summary.path("calendarDate").asText(null),
                lastNight,
                numDouble(summary, "weeklyAvg"),
                numDouble(summary, "lastNight5MinHigh"),
                summary.path("status").asText("UNKNOWN"),
                numDouble(baseline, "lowUpper"),
                numDouble(baseline, "balancedLow"),
                numDouble(baseline, "balancedUpper"),
                readingsCount
        );
    }

    private Map<String, BodyBatteryDayDto> normalizeBodyBattery(JsonNode raw, ZoneId tz) {
        if (raw == null) return Map.of();
        List<JsonNode> items = new ArrayList<>();
        if (raw.isArray()) raw.forEach(items::add);
        else if (raw.isObject()) items.add(raw);

        Map<String, BodyBatteryDayDto> out = new LinkedHashMap<>();
        for (JsonNode item : items) {
            String dateStr = item.path("date").asText("");
            if (dateStr.isEmpty()) continue;

            List<BodyBatteryPointDto> pts = new ArrayList<>();
            JsonNode arr = item.get("bodyBatteryValuesArray");
            if (arr != null && arr.isArray()) {
                for (JsonNode row : arr) {
                    if (row.isArray() && row.size() >= 2 && !row.get(0).isNull() && !row.get(1).isNull()) {
                        long ms = row.get(0).asLong(0);
                        int val = row.get(1).asInt();
                        if (ms > 0) {
                            String hm = Instant.ofEpochMilli(ms).atZone(tz).format(HM_FMT);
                            pts.add(new BodyBatteryPointDto(hm, val));
                        }
                    }
                }
            }
            if (pts.size() > 16) {
                int step = Math.max(1, pts.size() / 14);
                List<BodyBatteryPointDto> sampled = new ArrayList<>();
                for (int i = 0; i < pts.size(); i += step) {
                    sampled.add(pts.get(i));
                }
                if (!sampled.getLast().equals(pts.getLast())) {
                    sampled.add(pts.getLast());
                }
                pts = sampled;
            }

            Integer minVal = pts.stream().map(BodyBatteryPointDto::v).min(Integer::compareTo).orElse(null);
            Integer maxVal = pts.stream().map(BodyBatteryPointDto::v).max(Integer::compareTo).orElse(null);
            Integer latestVal = pts.isEmpty() ? null : pts.getLast().v();

            List<BodyBatteryEventDto> events = new ArrayList<>();
            JsonNode evArr = item.get("bodyBatteryActivityEvent");
            if (evArr != null && evArr.isArray()) {
                for (JsonNode ev : evArr) {
                    if (ev.isObject()) {
                        events.add(new BodyBatteryEventDto(
                                ev.path("eventType").asText(null),
                                numInt(ev, "bodyBatteryImpact")
                        ));
                    }
                }
            }

            out.put(dateStr, new BodyBatteryDayDto(
                    dateStr,
                    numInt(item, "charged"),
                    numInt(item, "drained"),
                    minVal,
                    maxVal,
                    latestVal,
                    pts,
                    events
            ));
        }
        return out;
    }

    private ActivityDto normalizeActivity(JsonNode ivAct, List<JsonNode> garminActs) {
        if ((ivAct == null || !ivAct.isObject()) && (garminActs == null || garminActs.isEmpty())) {
            return null;
        }

        JsonNode gMatch = null;
        if (garminActs != null && !garminActs.isEmpty()) {
            gMatch = garminActs.getFirst();
            if (ivAct != null && ivAct.hasNonNull("start_date_local")) {
                String ivRawStart = ivAct.get("start_date_local").asText("");
                String ivPrefix = ivRawStart.substring(0, Math.min(16, ivRawStart.length())).replace("T", " ");
                for (JsonNode ga : garminActs) {
                    String gStart = ga.path("startTimeLocal").asText("");
                    if (gStart.substring(0, Math.min(16, gStart.length())).equals(ivPrefix)) {
                        gMatch = ga;
                        break;
                    }
                }
            }
        }

        double distM = Optional.ofNullable(firstNonNull(numDouble(ivAct, "distance"), numDouble(gMatch, "distance"))).orElse(0.0);
        double movingS = Optional.ofNullable(firstNonNull(
                numDouble(ivAct, "moving_time"),
                firstNonNull(numDouble(gMatch, "movingDuration"), numDouble(gMatch, "duration"))
        )).orElse(0.0);
        Double avgSpeed = firstNonNull(
                numDouble(ivAct, "pace"),
                firstNonNull(numDouble(ivAct, "average_speed"), numDouble(gMatch, "averageSpeed"))
        );
        Double gapSpeed = numDouble(ivAct, "gap");

        Double garminElev = numDouble(gMatch, "elevationGain");
        Double ivElev = numDouble(ivAct, "total_elevation_gain");
        Double elevGain = garminElev != null ? garminElev : ivElev;
        Double elevLoss = firstNonNull(numDouble(gMatch, "elevationLoss"), numDouble(ivAct, "total_elevation_loss"));

        // HR Zones
        List<HrZoneDto> zonesOut = new ArrayList<>();
        JsonNode zTimes = ivAct != null ? ivAct.get("icu_hr_zone_times") : null;
        JsonNode zBounds = ivAct != null ? ivAct.get("icu_hr_zones") : null;
        if (zTimes != null && zTimes.isArray()) {
            long totalZ = 0;
            for (JsonNode s : zTimes) totalZ += s.asLong(0);
            int limit = Math.min(5, zTimes.size());
            for (int idx = 0; idx < limit; idx++) {
                int secs = zTimes.get(idx).asInt(0);
                double pct = totalZ > 0 ? round1(secs * 100.0 / totalZ) : 0.0;
                Integer upper = (zBounds != null && zBounds.isArray() && idx < zBounds.size()) ? zBounds.get(idx).asInt() : null;
                Integer lower = (zBounds != null && zBounds.isArray() && idx > 0 && (idx - 1) < zBounds.size())
                        ? zBounds.get(idx - 1).asInt() + 1
                        : null;
                String boundStr = (idx == 0 && upper != null)
                        ? "≤" + upper
                        : (lower != null && upper != null ? lower + "–" + upper : "");
                zonesOut.add(new HrZoneDto(
                        idx + 1,
                        ZONE_NAMES[idx],
                        boundStr,
                        secs,
                        fmtDurationClock((double) secs),
                        pct
                ));
            }
        }

        // KM Splits
        List<KmSplitDto> splitsOut = new ArrayList<>();
        JsonNode intervalsArr = ivAct != null ? ivAct.get("icu_intervals") : null;
        if (intervalsArr != null && intervalsArr.isArray()) {
            int idx = 0;
            for (JsonNode sp : intervalsArr) {
                if (!sp.isObject()) continue;
                Double cadRaw = numDouble(sp, "average_cadence");
                Integer spm = cadRaw != null && cadRaw > 0
                        ? (cadRaw < 120 ? (int) Math.round(cadRaw * 2) : (int) Math.round(cadRaw))
                        : null;
                double spDistKm = Optional.ofNullable(numDouble(sp, "distance")).orElse(0.0) / 1000.0;
                splitsOut.add(new KmSplitDto(
                        "KM " + (idx + 1),
                        String.format(Locale.US, "%.2f km", spDistKm),
                        fmtPace(numDouble(sp, "average_speed")),
                        fmtPace(numDouble(sp, "gap")),
                        roundToInt(numDouble(sp, "average_heartrate")),
                        roundToInt(numDouble(sp, "max_heartrate")),
                        spm,
                        Optional.ofNullable(numInt(sp, "zone")).orElse(1)
                ));
                idx++;
            }
        }

        Double cadIv = numDouble(ivAct, "average_cadence");
        Integer movingSpm = (cadIv != null && cadIv > 0)
                ? Integer.valueOf(cadIv < 120 ? (int) Math.round(cadIv * 2) : (int) Math.round(cadIv))
                : null;
        Double garminCadRaw = numDouble(gMatch, "averageRunningCadenceInStepsPerMinute");
        Integer garminSpm = (garminCadRaw != null && garminCadRaw > 0)
                ? Integer.valueOf((int) Math.round(garminCadRaw))
                : movingSpm;

        Double strideCm = null;
        if (numDouble(gMatch, "avgStrideLength") != null) {
            strideCm = round1(numDouble(gMatch, "avgStrideLength"));
        } else if (numDouble(ivAct, "average_step_length") != null) {
            strideCm = round1(numDouble(ivAct, "average_step_length") / 10.0);
        } else if (numDouble(ivAct, "average_stride") != null) {
            strideCm = round1(numDouble(ivAct, "average_stride") * 100.0);
        }

        Double voCm = null;
        if (numDouble(gMatch, "avgVerticalOscillation") != null) {
            voCm = round2(numDouble(gMatch, "avgVerticalOscillation"));
        } else if (numDouble(ivAct, "average_vertical_oscillation") != null) {
            voCm = round2(numDouble(ivAct, "average_vertical_oscillation") / 10.0);
        }

        String rawStart = firstNonBlank(
                ivAct != null ? ivAct.path("start_date_local").asText("") : "",
                gMatch != null ? gMatch.path("startTimeLocal").asText("") : ""
        ).replace("T", " ");
        String startLocal = rawStart.substring(0, Math.min(16, rawStart.length()));

        String name = firstNonBlank(
                ivAct != null ? ivAct.path("name").asText("") : "",
                gMatch != null ? gMatch.path("activityName").asText("") : "",
                "最新訓練"
        );
        String type = firstNonBlank(
                ivAct != null ? ivAct.path("type").asText("") : "",
                gMatch != null ? gMatch.path("activityType").path("typeKey").asText("") : "",
                "Run"
        );
        String device = firstNonBlank(
                ivAct != null ? ivAct.path("device_name").asText("") : "",
                gMatch != null ? gMatch.path("manufacturer").asText("") : "",
                "Garmin"
        );

        Double z1z2 = zonesOut.size() >= 2 ? round1(zonesOut.get(0).pct() + zonesOut.get(1).pct()) : null;

        return new ActivityDto(
                name,
                type,
                startLocal,
                device,
                round2(distM / 1000.0),
                fmtDurationClock(movingS),
                fmtPace(avgSpeed),
                gapSpeed != null && gapSpeed > 0 ? fmtPace(gapSpeed) : null,
                roundToInt(firstNonNull(numDouble(ivAct, "average_heartrate"), numDouble(gMatch, "averageHR"))),
                roundToInt(firstNonNull(numDouble(ivAct, "max_heartrate"), numDouble(gMatch, "maxHR"))),
                numInt(ivAct, "lthr"),
                elevGain != null ? (double) Math.round(elevGain) : null,
                elevLoss != null ? (double) Math.round(elevLoss) : null,
                garminElev != null ? (double) Math.round(garminElev) : null,
                ivElev != null ? (double) Math.round(ivElev) : null,
                numInt(ivAct, "icu_training_load"),
                numDouble(gMatch, "activityTrainingLoad") != null ? round1(numDouble(gMatch, "activityTrainingLoad")) : null,
                numDouble(ivAct, "trimp") != null ? round1(numDouble(ivAct, "trimp")) : null,
                numDouble(ivAct, "icu_intensity") != null ? round1(numDouble(ivAct, "icu_intensity")) : null,
                numDouble(gMatch, "aerobicTrainingEffect") != null ? round1(numDouble(gMatch, "aerobicTrainingEffect")) : null,
                numDouble(gMatch, "anaerobicTrainingEffect") != null ? round1(numDouble(gMatch, "anaerobicTrainingEffect")) : null,
                gMatch != null && gMatch.hasNonNull("trainingEffectLabel") ? gMatch.get("trainingEffectLabel").asText() : null,
                firstNonNull(roundToInt(numDouble(gMatch, "avgPower")), numInt(ivAct, "icu_average_watts")),
                firstNonNull(roundToInt(numDouble(gMatch, "normPower")), numInt(ivAct, "icu_weighted_avg_watts")),
                roundToInt(numDouble(gMatch, "maxPower")),
                roundToInt(firstNonNull(numDouble(ivAct, "calories"), numDouble(gMatch, "calories"))),
                roundToInt(numDouble(gMatch, "waterEstimated")),
                garminSpm,
                roundToInt(numDouble(gMatch, "maxRunningCadenceInStepsPerMinute")),
                movingSpm,
                roundToInt(firstNonNull(numDouble(gMatch, "avgGroundContactTime"), numDouble(ivAct, "average_stance_time"))),
                numDouble(ivAct, "average_stance_time_percent") != null ? round1(numDouble(ivAct, "average_stance_time_percent")) : null,
                strideCm,
                voCm,
                firstNonNull(numDouble(gMatch, "avgVerticalRatio"), numDouble(ivAct, "average_vertical_ratio")) != null
                        ? round1(firstNonNull(numDouble(gMatch, "avgVerticalRatio"), numDouble(ivAct, "average_vertical_ratio")))
                        : null,
                firstNonNull(numDouble(gMatch, "minTemperature"), numDouble(ivAct, "min_temp")),
                firstNonNull(numDouble(gMatch, "maxTemperature"), numDouble(ivAct, "max_temp")),
                numDouble(ivAct, "average_temp") != null ? round1(numDouble(ivAct, "average_temp")) : null,
                numInt(ivAct, "icu_rpe"),
                numInt(ivAct, "feel"),
                z1z2,
                zonesOut,
                splitsOut
        );
    }

    private static String fmtEpochMs(JsonNode node, ZoneId tz) {
        if (node == null || !node.isNumber()) return null;
        long ms = node.asLong(0);
        if (ms <= 100_000_000_000L) return null;
        return Instant.ofEpochMilli(ms).atZone(tz).format(HM_FMT);
    }

    private static Double numDouble(JsonNode node, String... path) {
        JsonNode cur = traverse(node, path);
        return (cur != null && cur.isNumber()) ? cur.asDouble() : null;
    }

    private static Integer numInt(JsonNode node, String... path) {
        JsonNode cur = traverse(node, path);
        return (cur != null && cur.isNumber()) ? (int) Math.round(cur.asDouble()) : null;
    }

    private static JsonNode traverse(JsonNode root, String... path) {
        JsonNode cur = root;
        for (String p : path) {
            if (cur == null || !cur.isObject()) return null;
            cur = cur.get(p);
        }
        return cur;
    }

    private static Integer roundToInt(Double val) {
        if (val == null || val == 0.0) return null;
        return (int) Math.round(val);
    }

    private static double round1(double val) {
        return Math.round(val * 10.0) / 10.0;
    }

    private static double round2(double val) {
        return Math.round(val * 100.0) / 100.0;
    }

    @SafeVarargs
    private static <T> T firstNonNull(T... items) {
        for (T item : items) {
            if (item != null) return item;
        }
        return null;
    }

    private static String firstNonBlank(String... items) {
        for (String s : items) {
            if (s != null && !s.isBlank()) return s;
        }
        return "";
    }
}
