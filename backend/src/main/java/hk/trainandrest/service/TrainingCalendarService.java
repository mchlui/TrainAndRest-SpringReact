package hk.trainandrest.service;

import com.fasterxml.jackson.databind.JsonNode;
import hk.trainandrest.client.GarminApiClient;
import hk.trainandrest.client.IntervalsApiClient;
import hk.trainandrest.client.IntervalsApiClient.IntervalsCalendarRangeBundle;
import hk.trainandrest.client.IntervalsApiClient.IntervalsRawBundle;
import hk.trainandrest.config.DashboardProperties;
import hk.trainandrest.exception.KeysRequiredException;
import hk.trainandrest.exception.UnauthorizedPasscodeException;
import hk.trainandrest.model.ApiDtos.*;
import org.springframework.stereotype.Service;

import java.time.DayOfWeek;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.time.temporal.TemporalAdjusters;
import java.time.temporal.WeekFields;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Aggregates multi-year monthly training mileage (Running, Swimming, Trail Running, Cycling)
 * and builds an Intervals.icu-inspired monthly calendar view with weekly summaries, daily wellness,
 * and activity cards. Strictly read-only and BYOK-isolated.
 */
@Service
public class TrainingCalendarService {

    private static final DateTimeFormatter TS_FMT = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");
    private static final List<String> SPORT_ORDER = List.of("run", "trail_run", "swim", "bike", "other");

    private record CachedCalendarSlice(
            IntervalsCalendarRangeBundle bundle,
            List<JsonNode> garminActivities,
            long fetchedEpochSec
    ) {
    }

    private record CachedHistorySlice(List<JsonNode> historyActivities, String timezone, long fetchedEpochSec) {
    }

    private final DashboardProperties properties;
    private final IntervalsApiClient intervalsClient;
    private final GarminApiClient garminClient;
    private final DashboardFacadeService dashboardFacadeService;

    private final Map<String, CachedCalendarSlice> serverMonthCache = new ConcurrentHashMap<>();
    private volatile CachedHistorySlice serverHistoryCache;

    public TrainingCalendarService(
            DashboardProperties properties,
            IntervalsApiClient intervalsClient,
            GarminApiClient garminClient,
            DashboardFacadeService dashboardFacadeService
    ) {
        this.properties = properties;
        this.intervalsClient = intervalsClient;
        this.garminClient = garminClient;
        this.dashboardFacadeService = dashboardFacadeService;
    }

    public TrainingCalendarResponse resolveTrainingCalendar(
            Integer yearParam,
            Integer monthParam,
            boolean includeHistory,
            boolean forceRefresh,
            Boolean anonParam,
            String queryToken,
            String headerToken,
            String userIntervalsKey,
            String userGarminKey
    ) {
        String byokIv = userIntervalsKey != null ? userIntervalsKey.trim() : "";
        String byokGm = userGarminKey != null ? userGarminKey.trim() : "";
        boolean usingByok = !byokIv.isEmpty() || !byokGm.isEmpty();

        if (!usingByok) {
            verifyServerPasscode(queryToken, headerToken);
        }

        boolean useAnon = anonParam != null ? anonParam : properties.isDefaultAnonymous();

        String resolvedIvKey;
        String resolvedGmKey;
        String keySource;
        if (usingByok) {
            if (byokIv.isEmpty()) {
                throw new KeysRequiredException(
                        "請喺「API Key 設定」同時填入 Intervals.icu API Key 以載入歷史訓練統計同行事曆。"
                );
            }
            resolvedIvKey = byokIv;
            resolvedGmKey = byokGm;
            keySource = "browser_local";
        } else {
            String serverIv = properties.getIntervalsApiKey();
            if (serverIv.isEmpty()) {
                throw new KeysRequiredException(
                        "請點擊右上角「API Key 設定」輸入你嘅 Intervals.icu API Key 以載入歷史訓練統計同行事曆。"
                );
            }
            resolvedIvKey = serverIv;
            resolvedGmKey = properties.resolveServerGarminKey();
            keySource = "server_env";
        }

        ZoneId defaultTz = IntervalsApiClient.resolveZone(properties.getTimezone());
        LocalDate nowDate = ZonedDateTime.now(defaultTz).toLocalDate();

        int targetYear = yearParam != null ? yearParam : nowDate.getYear();
        int targetMonth = monthParam != null ? monthParam : nowDate.getMonthValue();
        if (targetYear < 2000 || targetYear > 2100) {
            throw new IllegalArgumentException("年份必須介乎 2000 至 2100 之間。");
        }
        if (targetMonth < 1 || targetMonth > 12) {
            throw new IllegalArgumentException("月份必須介乎 1 至 12 之間。");
        }

        LocalDate firstOfMonth = LocalDate.of(targetYear, targetMonth, 1);
        LocalDate lastOfMonth = firstOfMonth.withDayOfMonth(firstOfMonth.lengthOfMonth());
        LocalDate gridStart = firstOfMonth.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        LocalDate gridEnd = lastOfMonth.with(TemporalAdjusters.nextOrSame(DayOfWeek.SUNDAY));

        IntervalsCalendarRangeBundle rangeBundle;
        List<JsonNode> garminMonthActs;
        List<JsonNode> historyList;
        boolean fromCache = false;

        if (usingByok) {
            // Strictly isolate BYOK requests: never cache user-supplied API keys on the server
            rangeBundle = intervalsClient.fetchCalendarRange(
                    resolvedIvKey, gridStart, gridEnd, includeHistory, properties.getTimezone()
            );
            garminMonthActs = !resolvedGmKey.isEmpty()
                    ? safeList(garminClient.fetchActivitiesInRange(resolvedGmKey, gridStart.toString(), gridEnd.toString()))
                    : List.of();
            historyList = rangeBundle.historyActivities();
        } else {
            String cacheKey = String.format("%04d-%02d", targetYear, targetMonth);
            long nowEpoch = Instant.now().getEpochSecond();
            int ttl = properties.getCacheTtlSeconds();

            if (forceRefresh) {
                serverMonthCache.remove(cacheKey);
                serverHistoryCache = null;
            }

            // Try reusing fresh history from DashboardFacadeService or local history cache
            List<JsonNode> cachedHist = null;
            String knownTz = properties.getTimezone();
            if (includeHistory && !forceRefresh) {
                CachedHistorySlice hs = serverHistoryCache;
                if (hs != null && (nowEpoch - hs.fetchedEpochSec()) < ttl) {
                    cachedHist = hs.historyActivities();
                    if (hs.timezone() != null && !hs.timezone().isBlank()) {
                        knownTz = hs.timezone();
                    }
                } else {
                    IntervalsRawBundle freshDash = dashboardFacadeService.getFreshServerIntervalsCache();
                    if (freshDash != null && freshDash.historyActivities() != null && !freshDash.historyActivities().isEmpty()) {
                        cachedHist = freshDash.historyActivities();
                        knownTz = freshDash.timezone();
                        serverHistoryCache = new CachedHistorySlice(cachedHist, knownTz, nowEpoch);
                    }
                }
            }

            CachedCalendarSlice cachedMonth = serverMonthCache.get(cacheKey);
            boolean monthHit = !forceRefresh && cachedMonth != null && (nowEpoch - cachedMonth.fetchedEpochSec()) < ttl;
            boolean needFetchHistory = includeHistory && cachedHist == null;

            if (monthHit && !needFetchHistory) {
                rangeBundle = cachedMonth.bundle();
                garminMonthActs = cachedMonth.garminActivities();
                historyList = includeHistory ? cachedHist : List.of();
                fromCache = true;
            } else {
                rangeBundle = intervalsClient.fetchCalendarRange(
                        resolvedIvKey, gridStart, gridEnd, needFetchHistory, knownTz
                );
                garminMonthActs = !resolvedGmKey.isEmpty()
                        ? safeList(garminClient.fetchActivitiesInRange(resolvedGmKey, gridStart.toString(), gridEnd.toString()))
                        : List.of();
                if (rangeBundle.ok()) {
                    long storedAt = Instant.now().getEpochSecond();
                    serverMonthCache.put(cacheKey, new CachedCalendarSlice(rangeBundle, garminMonthActs, storedAt));
                    if (needFetchHistory) {
                        serverHistoryCache = new CachedHistorySlice(
                                rangeBundle.historyActivities(), rangeBundle.timezone(), storedAt
                        );
                        historyList = rangeBundle.historyActivities();
                    } else {
                        historyList = includeHistory && cachedHist != null ? cachedHist : List.of();
                    }
                } else {
                    historyList = List.of();
                }
            }
        }

        return buildTrainingCalendarResponse(
                rangeBundle,
                garminMonthActs,
                historyList,
                targetYear,
                targetMonth,
                gridStart,
                gridEnd,
                useAnon,
                fromCache,
                keySource
        );
    }

    public TrainingCalendarResponse buildTrainingCalendarResponse(
            IntervalsCalendarRangeBundle rangeBundle,
            List<JsonNode> garminMonthActivities,
            List<JsonNode> historyActivities,
            int targetYear,
            int targetMonth,
            LocalDate gridStart,
            LocalDate gridEnd,
            boolean anonymous,
            boolean fromCache,
            String keySource
    ) {
        ZoneId tz = IntervalsApiClient.resolveZone(rangeBundle != null ? rangeBundle.timezone() : properties.getTimezone());
        ZonedDateTime nowLocal = ZonedDateTime.now(tz);
        String todayStr = (rangeBundle != null && rangeBundle.today() != null && !rangeBundle.today().isBlank())
                ? rangeBundle.today()
                : nowLocal.toLocalDate().toString();

        boolean ok = rangeBundle != null && rangeBundle.ok();
        String err = rangeBundle != null ? rangeBundle.error() : "無法讀取 Intervals.icu 數據";

        List<JsonNode> safeGarmin = safeList(garminMonthActivities);
        List<YearlyTrainingSummaryDto> years = aggregateHistoricalByYearAndMonth(
                historyActivities != null ? historyActivities : List.of(),
                safeGarmin
        );
        List<Integer> availableYears = years.stream().map(YearlyTrainingSummaryDto::year).toList();

        CalendarMonthDto calendar = buildCalendarMonth(
                targetYear,
                targetMonth,
                gridStart,
                gridEnd,
                todayStr,
                rangeBundle != null ? rangeBundle.wellness() : List.of(),
                rangeBundle != null ? rangeBundle.monthActivities() : List.of(),
                safeGarmin,
                anonymous
        );

        return new TrainingCalendarResponse(
                nowLocal.format(TS_FMT),
                tz.getId(),
                todayStr,
                anonymous,
                fromCache,
                keySource,
                ok,
                err,
                availableYears,
                years,
                calendar
        );
    }

    public static String classifySport(String rawType, String rawName) {
        String typeLower = rawType != null ? rawType.trim().toLowerCase(Locale.ROOT) : "";
        String nameLower = rawName != null ? rawName.trim().toLowerCase(Locale.ROOT) : "";

        if (typeLower.contains("trail")) {
            return "trail_run";
        }
        if (typeLower.contains("run") && (nameLower.contains("越野") || nameLower.contains("trail"))) {
            return "trail_run";
        }
        if (typeLower.contains("run")) {
            return "run";
        }
        if (typeLower.contains("swim")) {
            return "swim";
        }
        if (typeLower.contains("ride") || typeLower.contains("cycl") || typeLower.contains("bike")
                || typeLower.contains("velomobile")) {
            return "bike";
        }
        return "other";
    }

    public static String sportLabelZh(String sport) {
        return switch (sport) {
            case "run" -> "跑步";
            case "swim" -> "游水";
            case "trail_run" -> "越野跑";
            case "bike" -> "單車";
            default -> "其他";
        };
    }

    private static String anonymizedActivityName(String sport) {
        return switch (sport) {
            case "run" -> "跑步訓練";
            case "swim" -> "游水訓練";
            case "trail_run" -> "越野跑訓練";
            case "bike" -> "單車訓練";
            default -> "其他體能訓練";
        };
    }

    private static final class SportAccumulator {
        double distM = 0.0;
        int secs = 0;
        int count = 0;
        int load = 0;

        void add(double d, int s, int l) {
            this.distM += Math.max(0.0, d);
            this.secs += Math.max(0, s);
            this.count += 1;
            this.load += Math.max(0, l);
        }

        SportMonthMetricDto toDto() {
            return new SportMonthMetricDto(
                    round2(distM / 1000.0),
                    secs,
                    fmtCompactDuration(secs),
                    count,
                    load
            );
        }
    }

    private static final class MonthAccumulator {
        final Map<String, SportAccumulator> sports = new LinkedHashMap<>();
        int totalElevM = 0;

        MonthAccumulator() {
            for (String s : SPORT_ORDER) {
                sports.put(s, new SportAccumulator());
            }
        }

        void add(String sport, double distM, int secs, int load, int elevM) {
            SportAccumulator acc = sports.getOrDefault(sport, sports.get("other"));
            acc.add(distM, secs, load);
            totalElevM += Math.max(0, elevM);
        }
    }

    static List<YearlyTrainingSummaryDto> aggregateHistoricalByYearAndMonth(
            List<JsonNode> historyActivities,
            List<JsonNode> garminActivities
    ) {
        if (historyActivities == null || historyActivities.isEmpty()) {
            return List.of();
        }

        // year -> month (1..12) -> accumulator
        TreeMap<Integer, MonthAccumulator[]> byYear = new TreeMap<>(Comparator.reverseOrder());

        for (JsonNode act : historyActivities) {
            if (act == null || !act.isObject()) continue;
            String rawStart = act.path("start_date_local").asText("");
            if (rawStart.length() < 10) continue;

            int year;
            int month;
            try {
                year = Integer.parseInt(rawStart.substring(0, 4));
                month = Integer.parseInt(rawStart.substring(5, 7));
            } catch (NumberFormatException ignored) {
                continue;
            }
            if (month < 1 || month > 12) continue;

            String rawType = act.path("type").asText("");
            String rawName = act.path("name").asText("");
            String sport = classifySport(rawType, rawName);

            double distM = Optional.ofNullable(numDouble(act, "distance")).orElse(0.0);
            int secs = extractDurationSeconds(act);
            int load = Optional.ofNullable(numInt(act, "icu_training_load")).orElse(0);
            JsonNode gMatch = findMatchingGarminActivity(rawStart, garminActivities);
            Integer gElev = numInt(gMatch, "elevationGain");
            Integer ivElev = numInt(act, "total_elevation_gain");
            int elevM = Optional.ofNullable(gElev != null ? gElev : ivElev).orElse(0);

            MonthAccumulator[] monthsArr = byYear.computeIfAbsent(year, y -> {
                MonthAccumulator[] arr = new MonthAccumulator[12];
                for (int i = 0; i < 12; i++) {
                    arr[i] = new MonthAccumulator();
                }
                return arr;
            });
            monthsArr[month - 1].add(sport, distM, secs, load, elevM);
        }

        List<YearlyTrainingSummaryDto> out = new ArrayList<>();
        for (Map.Entry<Integer, MonthAccumulator[]> entry : byYear.entrySet()) {
            int year = entry.getKey();
            MonthAccumulator[] monthsArr = entry.getValue();

            double yRunKm = 0.0;
            double ySwimKm = 0.0;
            double yTrailKm = 0.0;
            double yBikeKm = 0.0;
            double yOtherKm = 0.0;
            int ySecs = 0;
            int yLoad = 0;
            int yElev = 0;
            int yCount = 0;

            List<MonthlyTrainingRowDto> monthDtos = new ArrayList<>(12);
            for (int m = 1; m <= 12; m++) {
                MonthAccumulator ma = monthsArr[m - 1];
                SportMonthMetricDto run = ma.sports.get("run").toDto();
                SportMonthMetricDto swim = ma.sports.get("swim").toDto();
                SportMonthMetricDto trail = ma.sports.get("trail_run").toDto();
                SportMonthMetricDto bike = ma.sports.get("bike").toDto();
                SportMonthMetricDto other = ma.sports.get("other").toDto();

                double totalKm = round2(run.distanceKm() + swim.distanceKm() + trail.distanceKm()
                        + bike.distanceKm() + other.distanceKm());
                int totalSecs = run.durationSeconds() + swim.durationSeconds() + trail.durationSeconds()
                        + bike.durationSeconds() + other.durationSeconds();
                int totalLoad = run.load() + swim.load() + trail.load() + bike.load() + other.load();
                int totalCount = run.count() + swim.count() + trail.count() + bike.count() + other.count();

                monthDtos.add(new MonthlyTrainingRowDto(
                        year,
                        m,
                        String.format("%04d-%02d", year, m),
                        run.distanceKm(),
                        swim.distanceKm(),
                        trail.distanceKm(),
                        bike.distanceKm(),
                        other.distanceKm(),
                        totalKm,
                        totalSecs,
                        fmtCompactDuration(totalSecs),
                        totalLoad,
                        ma.totalElevM,
                        totalCount,
                        run,
                        swim,
                        trail,
                        bike,
                        other
                ));

                yRunKm += run.distanceKm();
                ySwimKm += swim.distanceKm();
                yTrailKm += trail.distanceKm();
                yBikeKm += bike.distanceKm();
                yOtherKm += other.distanceKm();
                ySecs += totalSecs;
                yLoad += totalLoad;
                yElev += ma.totalElevM;
                yCount += totalCount;
            }

            double yTotalKm = round2(yRunKm + ySwimKm + yTrailKm + yBikeKm + yOtherKm);
            out.add(new YearlyTrainingSummaryDto(
                    year,
                    round2(yRunKm),
                    round2(ySwimKm),
                    round2(yTrailKm),
                    round2(yBikeKm),
                    round2(yOtherKm),
                    yTotalKm,
                    ySecs,
                    fmtCompactDuration(ySecs),
                    yLoad,
                    yElev,
                    yCount,
                    monthDtos
            ));
        }

        return out;
    }

    static CalendarMonthDto buildCalendarMonth(
            int year,
            int month,
            LocalDate gridStart,
            LocalDate gridEnd,
            String todayStr,
            List<JsonNode> wellnessNodes,
            List<JsonNode> activityNodes,
            List<JsonNode> garminActivityNodes,
            boolean anonymous
    ) {
        Map<String, CalendarWellnessDto> wellnessByDate = new HashMap<>();
        if (wellnessNodes != null) {
            for (JsonNode w : wellnessNodes) {
                if (w == null || !w.isObject()) continue;
                String dStr = w.path("id").asText("");
                if (dStr.length() < 10) continue;
                dStr = dStr.substring(0, 10);

                Integer sleepSecs = numInt(w, "sleepSecs");
                Integer sleepScore = numInt(w, "sleepScore");
                Integer sleepQuality = numInt(w, "sleepQuality");
                Double weight = anonymous ? null : numDouble(w, "weight");
                if (weight != null) weight = round1(weight);
                Integer rhr = numInt(w, "restingHR");
                Double hrv = numDouble(w, "hrv");
                if (hrv != null) hrv = round1(hrv);
                Integer steps = numInt(w, "steps");
                Double ctl = numDouble(w, "ctl");
                Double atl = numDouble(w, "atl");
                Double tsb = (ctl != null && atl != null) ? round1(ctl - atl) : null;
                if (ctl != null) ctl = round1(ctl);
                if (atl != null) atl = round1(atl);
                Double ramp = numDouble(w, "rampRate");
                if (ramp != null) ramp = round1(ramp);

                wellnessByDate.put(dStr, new CalendarWellnessDto(
                        dStr,
                        sleepSecs,
                        sleepSecs != null && sleepSecs > 0 ? fmtCompactDuration(sleepSecs) : null,
                        sleepScore,
                        sleepQuality,
                        weight,
                        rhr,
                        hrv,
                        steps,
                        ctl,
                        atl,
                        tsb,
                        ramp
                ));
            }
        }

        Map<String, List<CalendarActivityDto>> actsByDate = new HashMap<>();
        if (activityNodes != null) {
            List<JsonNode> sorted = new ArrayList<>(activityNodes);
            sorted.sort(Comparator.comparing(n -> n.path("start_date_local").asText("")));

            for (JsonNode a : sorted) {
                if (a == null || !a.isObject()) continue;
                String rawStart = a.path("start_date_local").asText("");
                if (rawStart.length() < 10) continue;
                String dStr = rawStart.substring(0, 10);
                String startLocal = rawStart.replace("T", " ");
                if (startLocal.length() > 16) startLocal = startLocal.substring(0, 16);

                String id = a.path("id").asText("");
                String rawType = a.path("type").asText("Workout");
                String rawName = a.path("name").asText("");
                String sport = classifySport(rawType, rawName);
                String sportLabel = sportLabelZh(sport);
                String displayName = anonymous
                        ? anonymizedActivityName(sport)
                        : (!rawName.isBlank() ? rawName : sportLabel);

                double distM = Optional.ofNullable(numDouble(a, "distance")).orElse(0.0);
                double distKm = round2(distM / 1000.0);
                int secs = extractDurationSeconds(a);
                String durationCompact = fmtCompactDuration(secs);

                Double avgSpeed = firstNonNull(numDouble(a, "pace"), numDouble(a, "average_speed"));
                if ((avgSpeed == null || avgSpeed <= 0.05) && distM > 0 && secs > 0) {
                    avgSpeed = distM / secs;
                }
                String paceOrSpeed = formatSportPaceOrSpeed(sport, distM, secs, avgSpeed);

                Double gapSpeed = numDouble(a, "gap");
                String gapStr = (gapSpeed != null && gapSpeed > 0.1 && ("run".equals(sport) || "trail_run".equals(sport)))
                        ? TelemetryAnalyzerService.fmtPace(gapSpeed) + "/km"
                        : null;

                Integer avgHr = numInt(a, "average_heartrate");
                Integer maxHr = numInt(a, "max_heartrate");
                Integer load = numInt(a, "icu_training_load");
                JsonNode gMatch = findMatchingGarminActivity(rawStart, garminActivityNodes);
                Integer garminElev = numInt(gMatch, "elevationGain");
                Integer intervalsElev = numInt(a, "total_elevation_gain");
                Integer elevGain = garminElev != null ? garminElev : intervalsElev;
                String elevSource = garminElev != null ? "garmin" : (intervalsElev != null ? "intervals" : null);
                Integer calories = firstNonNull(numInt(a, "calories"), numInt(gMatch, "calories"));
                Integer rpe = numInt(a, "icu_rpe");
                Integer feel = numInt(a, "feel");
                Double intensity = numDouble(a, "icu_intensity");
                if (intensity != null) intensity = round1(intensity);

                List<Double> hrZonePcts = extractHrZonePcts(a.get("icu_hr_zone_times"));

                actsByDate.computeIfAbsent(dStr, k -> new ArrayList<>())
                        .add(new CalendarActivityDto(
                                id,
                                dStr,
                                startLocal,
                                displayName,
                                rawType,
                                sport,
                                sportLabel,
                                distKm,
                                secs,
                                durationCompact,
                                paceOrSpeed,
                                gapStr,
                                avgHr,
                                maxHr,
                                load,
                                elevGain,
                                garminElev,
                                intervalsElev,
                                elevSource,
                                calories,
                                rpe,
                                feel,
                                intensity,
                                hrZonePcts
                        ));
            }
        }

        List<CalendarWeekDto> weeks = new ArrayList<>();
        LocalDate cursor = gridStart;
        while (!cursor.isAfter(gridEnd)) {
            LocalDate weekStart = cursor;
            LocalDate weekEnd = cursor.plusDays(6);
            int weekNum = weekStart.get(WeekFields.ISO.weekOfWeekBasedYear());

            List<CalendarDayDto> days = new ArrayList<>(7);
            int wTotalSecs = 0;
            double wTotalDistKm = 0.0;
            int wTotalLoad = 0;
            int wTotalCals = 0;
            int wTotalElev = 0;

            Map<String, SportAccumulator> weekSports = new LinkedHashMap<>();
            for (String sp : SPORT_ORDER) {
                weekSports.put(sp, new SportAccumulator());
            }

            Double weekCtl = null;
            Double weekAtl = null;
            Double weekTsb = null;
            Double weekRamp = null;

            for (int d = 0; d < 7; d++) {
                LocalDate day = weekStart.plusDays(d);
                String dStr = day.toString();
                boolean inMonth = day.getYear() == year && day.getMonthValue() == month;
                boolean isToday = dStr.equals(todayStr);

                CalendarWellnessDto wDto = wellnessByDate.get(dStr);
                if (wDto != null && (wDto.ctl() != null || wDto.atl() != null)) {
                    // Use the latest wellness snapshot within the week (up to Sunday / today)
                    if (dStr.compareTo(todayStr) <= 0 || weekCtl == null) {
                        weekCtl = wDto.ctl();
                        weekAtl = wDto.atl();
                        weekTsb = wDto.tsb();
                        weekRamp = wDto.rampRate();
                    }
                }

                List<CalendarActivityDto> dayActs = actsByDate.getOrDefault(dStr, List.of());
                for (CalendarActivityDto act : dayActs) {
                    wTotalSecs += act.durationSeconds();
                    wTotalDistKm += act.distanceKm();
                    wTotalLoad += act.load() != null ? act.load() : 0;
                    wTotalCals += act.calories() != null ? act.calories() : 0;
                    wTotalElev += act.elevGainM() != null ? act.elevGainM() : 0;

                    SportAccumulator acc = weekSports.getOrDefault(act.sport(), weekSports.get("other"));
                    acc.add(act.distanceKm() * 1000.0, act.durationSeconds(), act.load() != null ? act.load() : 0);
                }

                days.add(new CalendarDayDto(
                        dStr,
                        day.getDayOfMonth(),
                        day.getDayOfWeek().getValue(),
                        inMonth,
                        isToday,
                        wDto,
                        dayActs
                ));
            }

            List<CalendarWeekSportTotalDto> sportTotals = new ArrayList<>();
            for (Map.Entry<String, SportAccumulator> spEntry : weekSports.entrySet()) {
                SportAccumulator acc = spEntry.getValue();
                if (acc.count > 0) {
                    sportTotals.add(new CalendarWeekSportTotalDto(
                            spEntry.getKey(),
                            sportLabelZh(spEntry.getKey()),
                            acc.secs,
                            fmtCompactDuration(acc.secs),
                            round2(acc.distM / 1000.0),
                            acc.load,
                            acc.count
                    ));
                }
            }

            weeks.add(new CalendarWeekDto(
                    weekNum,
                    weekStart.toString(),
                    weekEnd.toString(),
                    wTotalSecs,
                    fmtCompactDuration(wTotalSecs),
                    round2(wTotalDistKm),
                    wTotalLoad,
                    wTotalCals,
                    wTotalElev,
                    weekCtl,
                    weekAtl,
                    weekTsb,
                    weekRamp,
                    sportTotals,
                    days
            ));

            cursor = cursor.plusDays(7);
        }

        return new CalendarMonthDto(
                year,
                month,
                gridStart.toString(),
                gridEnd.toString(),
                todayStr,
                weeks
        );
    }

    public static String fmtCompactDuration(int seconds) {
        if (seconds <= 0) {
            return "0m";
        }
        int totalMins = (int) Math.round(seconds / 60.0);
        if (totalMins <= 0) {
            return "1m";
        }
        int hrs = totalMins / 60;
        int mins = totalMins % 60;
        if (hrs > 0) {
            return mins > 0 ? String.format("%dh%dm", hrs, mins) : String.format("%dh", hrs);
        }
        return String.format("%dm", mins);
    }

    private static String formatSportPaceOrSpeed(String sport, double distM, int secs, Double speedMps) {
        if ("swim".equals(sport)) {
            if (distM <= 0 || secs <= 0) return null;
            double secPer100 = secs / (distM / 100.0);
            int mins = (int) (secPer100 / 60);
            int rem = (int) Math.round(secPer100 % 60);
            if (rem == 60) {
                mins += 1;
                rem = 0;
            }
            return String.format("%d:%02d/100m", mins, rem);
        }
        if ("bike".equals(sport)) {
            if (speedMps != null && speedMps > 0.2) {
                return String.format(Locale.US, "%.1f km/h", speedMps * 3.6);
            }
            if (distM > 0 && secs > 0) {
                return String.format(Locale.US, "%.1f km/h", (distM / 1000.0) / (secs / 3600.0));
            }
            return null;
        }
        if ("run".equals(sport) || "trail_run".equals(sport)) {
            if (speedMps != null && speedMps > 0.1) {
                return TelemetryAnalyzerService.fmtPace(speedMps) + "/km";
            }
            return null;
        }
        if (distM > 100 && secs > 0 && speedMps != null && speedMps > 0.2) {
            return TelemetryAnalyzerService.fmtPace(speedMps) + "/km";
        }
        return null;
    }

    private static List<Double> extractHrZonePcts(JsonNode zTimes) {
        if (zTimes == null || !zTimes.isArray() || zTimes.isEmpty()) {
            return List.of();
        }
        long total = 0;
        int limit = Math.min(7, zTimes.size());
        long[] raw = new long[limit];
        for (int i = 0; i < limit; i++) {
            long v = Math.max(0, zTimes.get(i).asLong(0));
            raw[i] = v;
            total += v;
        }
        if (total <= 0) {
            return List.of();
        }
        List<Double> pcts = new ArrayList<>(limit);
        for (int i = 0; i < limit; i++) {
            pcts.add(round1(raw[i] * 100.0 / total));
        }
        return pcts;
    }

    private static int extractDurationSeconds(JsonNode act) {
        Double mv = numDouble(act, "moving_time");
        if (mv != null && mv > 0) return (int) Math.round(mv);
        Double rec = numDouble(act, "recording_time");
        if (rec != null && rec > 0) return (int) Math.round(rec);
        Double el = numDouble(act, "elapsed_time");
        if (el != null && el > 0) return (int) Math.round(el);
        return 0;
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

    private static JsonNode findMatchingGarminActivity(String ivRawStart, List<JsonNode> garminActs) {
        if (ivRawStart == null || ivRawStart.length() < 16 || garminActs == null || garminActs.isEmpty()) {
            return null;
        }
        String ivPrefix = ivRawStart.substring(0, 16).replace("T", " ");
        for (JsonNode ga : garminActs) {
            if (ga == null || !ga.isObject()) continue;
            String gStart = ga.path("startTimeLocal").asText("");
            if (gStart.length() >= 16 && gStart.substring(0, 16).replace("T", " ").equals(ivPrefix)) {
                return ga;
            }
        }
        // Fallback: match within ±2 minutes on the same local date
        LocalDateTime ivDt = parseLocalStart(ivRawStart);
        if (ivDt == null) {
            return null;
        }
        JsonNode closest = null;
        long bestDiffSec = Long.MAX_VALUE;
        for (JsonNode ga : garminActs) {
            if (ga == null || !ga.isObject()) continue;
            LocalDateTime gDt = parseLocalStart(ga.path("startTimeLocal").asText(""));
            if (gDt == null) continue;
            long diffSec = Math.abs(Duration.between(ivDt, gDt).getSeconds());
            if (diffSec <= 120 && diffSec < bestDiffSec) {
                bestDiffSec = diffSec;
                closest = ga;
            }
        }
        return closest;
    }

    private static LocalDateTime parseLocalStart(String raw) {
        if (raw == null || raw.length() < 16) return null;
        try {
            String normalized = raw.trim().replace(" ", "T");
            if (normalized.length() >= 19) {
                return LocalDateTime.parse(normalized.substring(0, 19));
            }
            return LocalDateTime.parse(normalized.substring(0, 16) + ":00");
        } catch (Exception ignored) {
            return null;
        }
    }

    private static List<JsonNode> safeList(List<JsonNode> list) {
        return list != null ? list : List.of();
    }

    private static Double numDouble(JsonNode node, String field) {
        if (node == null || !node.isObject()) return null;
        JsonNode val = node.get(field);
        return (val != null && val.isNumber()) ? val.asDouble() : null;
    }

    private static Integer numInt(JsonNode node, String field) {
        Double d = numDouble(node, field);
        return d != null ? (int) Math.round(d) : null;
    }

    @SafeVarargs
    private static <T> T firstNonNull(T... items) {
        for (T item : items) {
            if (item != null) return item;
        }
        return null;
    }

    private static double round1(double v) {
        return Math.round(v * 10.0) / 10.0;
    }

    private static double round2(double v) {
        return Math.round(v * 100.0) / 100.0;
    }
}
