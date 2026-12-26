package hk.trainandrest.model;

import com.fasterxml.jackson.annotation.JsonProperty;

import java.util.List;

/**
 * Strongly-typed Java 21 Record DTOs for all RESTful endpoints (zero Lombok required for Eclipse / STS4 / IntelliJ).
 */
public final class ApiDtos {

    private ApiDtos() {
    }

    public record HealthResponse(
            String status,
            @JsonProperty("read_only") boolean readOnly,
            @JsonProperty("byok_supported") boolean byokSupported,
            @JsonProperty("server_keys_configured") boolean serverKeysConfigured,
            @JsonProperty("intervals_configured") boolean intervalsConfigured,
            @JsonProperty("garmin_configured") boolean garminConfigured,
            @JsonProperty("gemini_configured") boolean geminiConfigured,
            @JsonProperty("passcode_protected") boolean passcodeProtected
    ) {
    }

    public record ApiErrorResponse(
            int status,
            String code,
            String message,
            @JsonProperty("needs_keys") boolean needsKeys
    ) {
    }

    public record WindowDto(
            String yesterday,
            String today
    ) {
    }

    public record SourceStatusDto(
            boolean ok,
            String error
    ) {
    }

    public record SourcesDto(
            SourceStatusDto intervals,
            SourceStatusDto garmin
    ) {
    }

    public record MetaDto(
            @JsonProperty("fetched_at_local") String fetchedAtLocal,
            @JsonProperty("last_watch_sync") String lastWatchSync,
            String timezone,
            WindowDto window,
            @JsonProperty("athlete_name") String athleteName,
            String device,
            boolean anonymous,
            @JsonProperty("read_only") boolean readOnly,
            @JsonProperty("from_cache") boolean fromCache,
            @JsonProperty("key_source") String keySource,
            SourcesDto sources
    ) {
    }

    public record BadgeDto(
            String text,
            String tone
    ) {
    }

    public record CoachingDto(
            @JsonProperty("readiness_score") int readinessScore,
            @JsonProperty("readiness_level") String readinessLevel,
            @JsonProperty("readiness_source") String readinessSource,
            List<BadgeDto> badges,
            String headline,
            @JsonProperty("training_tips") List<String> trainingTips,
            @JsonProperty("recovery_tips") List<String> recoveryTips,
            @JsonProperty("technique_tips") List<String> techniqueTips
    ) {
    }

    public record TimelineRowDto(
            String date,
            @JsonProperty("short_date") String shortDate,
            double ctl,
            double atl,
            double tsb,
            double acwr,
            @JsonProperty("ramp_rate") double rampRate,
            Double hrv,
            Integer rhr,
            @JsonProperty("sleep_seconds") Integer sleepSeconds,
            @JsonProperty("sleep_hk") String sleepHk,
            @JsonProperty("sleep_score") Double sleepScore,
            Integer steps,
            Integer floors,
            Double vo2max,
            Integer stress,
            @JsonProperty("spo2_avg") Double spo2Avg,
            @JsonProperty("spo2_min") Double spo2Min,
            @JsonProperty("spo2_sleep") Double spo2Sleep,
            @JsonProperty("bb_max") Integer bbMax,
            @JsonProperty("bb_latest") Integer bbLatest,
            @JsonProperty("bb_charged") Integer bbCharged,
            @JsonProperty("bb_drained") Integer bbDrained
    ) {
    }

    public record Vo2MaxRankDto(
            double value,
            String level,
            @JsonProperty("level_zh") String levelZh,
            @JsonProperty("percentile_label") String percentileLabel,
            @JsonProperty("age_group") String ageGroup,
            String gender,
            @JsonProperty("fair_min") double fairMin,
            @JsonProperty("good_min") double goodMin,
            @JsonProperty("excellent_min") double excellentMin,
            @JsonProperty("superior_min") double superiorMin,
            @JsonProperty("gauge_pct") double gaugePct
    ) {
    }

    public record RunningPbDto(
            String key,
            String label,
            @JsonProperty("distance_km") double distanceKm,
            @JsonProperty("actual_distance_km") Double actualDistanceKm,
            Integer seconds,
            @JsonProperty("time_clock") String timeClock,
            String pace,
            String date
    ) {
    }

    public record TriathlonLegDto(
            @JsonProperty("distance_km") double distanceKm,
            int seconds,
            @JsonProperty("time_clock") String timeClock,
            @JsonProperty("pace_or_speed") String paceOrSpeed
    ) {
    }

    public record TriathlonPbDto(
            String key,
            String label,
            @JsonProperty("distance_km") double distanceKm,
            @JsonProperty("actual_distance_km") Double actualDistanceKm,
            Integer seconds,
            @JsonProperty("time_clock") String timeClock,
            @JsonProperty("transitions_clock") String transitionsClock,
            String date,
            TriathlonLegDto swim,
            TriathlonLegDto bike,
            TriathlonLegDto run
    ) {
    }

    public record VitalsDto(
            TimelineRowDto latest,
            TimelineRowDto previous,
            @JsonProperty("vo2_max") Double vo2Max,
            @JsonProperty("vo2_rank") Vo2MaxRankDto vo2Rank,
            @JsonProperty("running_pbs") List<RunningPbDto> runningPbs,
            @JsonProperty("triathlon_pbs") List<TriathlonPbDto> triathlonPbs,
            @JsonProperty("fitness_age") Double fitnessAge,
            @JsonProperty("chronological_age") Integer chronologicalAge,
            @JsonProperty("stress_today") Integer stressToday,
            @JsonProperty("stress_yesterday") Integer stressYesterday,
            @JsonProperty("stress_rest_pct") Integer stressRestPct,
            @JsonProperty("rhr_7d_avg") Integer rhr7dAvg,
            @JsonProperty("spo2_sleep_avg") Double spo2SleepAvg,
            @JsonProperty("spo2_sleep_min") Double spo2SleepMin
    ) {
    }

    public record HrvSummaryDto(
            String date,
            @JsonProperty("last_night_avg") Double lastNightAvg,
            @JsonProperty("weekly_avg") Double weeklyAvg,
            @JsonProperty("five_min_high") Double fiveMinHigh,
            String status,
            @JsonProperty("low_upper") Double lowUpper,
            @JsonProperty("balanced_low") Double balancedLow,
            @JsonProperty("balanced_upper") Double balancedUpper,
            @JsonProperty("readings_count") int readingsCount
    ) {
    }

    public record SleepSummaryDto(
            String date,
            @JsonProperty("sleep_seconds") int sleepSeconds,
            @JsonProperty("duration_hk") String durationHk,
            Integer score,
            String qualifier,
            @JsonProperty("deep_seconds") int deepSeconds,
            @JsonProperty("light_seconds") int lightSeconds,
            @JsonProperty("rem_seconds") int remSeconds,
            @JsonProperty("awake_seconds") int awakeSeconds,
            @JsonProperty("deep_hk") String deepHk,
            @JsonProperty("light_hk") String lightHk,
            @JsonProperty("rem_hk") String remHk,
            @JsonProperty("awake_hk") String awakeHk,
            @JsonProperty("deep_pct") double deepPct,
            @JsonProperty("light_pct") double lightPct,
            @JsonProperty("rem_pct") double remPct,
            @JsonProperty("awake_pct") double awakePct,
            @JsonProperty("awake_count") int awakeCount,
            @JsonProperty("avg_stress") Double avgStress,
            @JsonProperty("avg_hr") Double avgHr,
            @JsonProperty("avg_spo2") Double avgSpo2,
            @JsonProperty("lowest_spo2") Double lowestSpo2,
            @JsonProperty("avg_respiration") Double avgRespiration,
            @JsonProperty("start_hm") String startHm,
            @JsonProperty("end_hm") String endHm,
            @JsonProperty("recommended_need_hk") String recommendedNeedHk,
            @JsonProperty("baseline_need_hk") String baselineNeedHk,
            @JsonProperty("need_mins") Integer needMins
    ) {
    }

    public record BodyBatteryPointDto(
            String t,
            int v
    ) {
    }

    public record BodyBatteryEventDto(
            String type,
            Integer impact
    ) {
    }

    public record BodyBatteryDayDto(
            String date,
            Integer charged,
            Integer drained,
            Integer min,
            Integer max,
            Integer latest,
            List<BodyBatteryPointDto> points,
            List<BodyBatteryEventDto> events
    ) {
    }

    public record DayPairDto<T>(
            T today,
            T yesterday
    ) {
    }

    public record HrZoneDto(
            int zone,
            String name,
            String bounds,
            int seconds,
            String duration,
            double pct
    ) {
    }

    public record KmSplitDto(
            String km,
            @JsonProperty("dist_km") String distKm,
            String pace,
            String gap,
            @JsonProperty("avg_hr") Integer avgHr,
            @JsonProperty("max_hr") Integer maxHr,
            @JsonProperty("cadence_spm") Integer cadenceSpm,
            int zone
    ) {
    }

    public record ActivityDto(
            String name,
            String type,
            @JsonProperty("start_local") String startLocal,
            String device,
            @JsonProperty("distance_km") double distanceKm,
            @JsonProperty("duration_clock") String durationClock,
            String pace,
            String gap,
            @JsonProperty("avg_hr") Integer avgHr,
            @JsonProperty("max_hr") Integer maxHr,
            Integer lthr,
            @JsonProperty("elev_gain_m") Double elevGainM,
            @JsonProperty("elev_loss_m") Double elevLossM,
            @JsonProperty("garmin_elev_m") Double garminElevM,
            @JsonProperty("intervals_elev_m") Double intervalsElevM,
            @JsonProperty("icu_load") Integer icuLoad,
            @JsonProperty("garmin_load") Double garminLoad,
            Double trimp,
            @JsonProperty("intensity_pct") Double intensityPct,
            @JsonProperty("aerobic_te") Double aerobicTe,
            @JsonProperty("anaerobic_te") Double anaerobicTe,
            @JsonProperty("te_label") String teLabel,
            @JsonProperty("avg_power") Integer avgPower,
            @JsonProperty("norm_power") Integer normPower,
            @JsonProperty("max_power") Integer maxPower,
            Integer calories,
            @JsonProperty("water_ml") Integer waterMl,
            @JsonProperty("cadence_spm") Integer cadenceSpm,
            @JsonProperty("max_cadence_spm") Integer maxCadenceSpm,
            @JsonProperty("moving_cadence_spm") Integer movingCadenceSpm,
            @JsonProperty("gct_ms") Integer gctMs,
            @JsonProperty("gct_pct") Double gctPct,
            @JsonProperty("stride_cm") Double strideCm,
            @JsonProperty("vertical_osc_cm") Double verticalOscCm,
            @JsonProperty("vertical_ratio_pct") Double verticalRatioPct,
            @JsonProperty("temp_min") Double tempMin,
            @JsonProperty("temp_max") Double tempMax,
            @JsonProperty("temp_avg") Double tempAvg,
            Integer rpe,
            Integer feel,
            @JsonProperty("z1_z2_pct") Double z1Z2Pct,
            List<HrZoneDto> zones,
            List<KmSplitDto> splits
    ) {
        public ActivityDto withRedactedName() {
            return new ActivityDto(
                    "戶外有氧訓練", type, startLocal, device, distanceKm, durationClock, pace, gap,
                    avgHr, maxHr, lthr, elevGainM, elevLossM, garminElevM, intervalsElevM,
                    icuLoad, garminLoad, trimp, intensityPct, aerobicTe, anaerobicTe, teLabel,
                    avgPower, normPower, maxPower, calories, waterMl, cadenceSpm, maxCadenceSpm,
                    movingCadenceSpm, gctMs, gctPct, strideCm, verticalOscCm, verticalRatioPct,
                    tempMin, tempMax, tempAvg, rpe, feel, z1Z2Pct, zones, splits
            );
        }
    }

    public record DashboardResponse(
            MetaDto meta,
            CoachingDto coaching,
            VitalsDto vitals,
            List<TimelineRowDto> timeline,
            DayPairDto<HrvSummaryDto> hrv,
            DayPairDto<SleepSummaryDto> sleep,
            @JsonProperty("body_battery") DayPairDto<BodyBatteryDayDto> bodyBattery,
            ActivityDto activity
    ) {
    }

    public record LoadTrendsResponse(
            MetaDto meta,
            TimelineRowDto latest,
            TimelineRowDto previous,
            List<TimelineRowDto> timeline
    ) {
    }

    public record RecoveryResourceResponse(
            MetaDto meta,
            VitalsDto vitals,
            DayPairDto<HrvSummaryDto> hrv,
            DayPairDto<SleepSummaryDto> sleep,
            @JsonProperty("body_battery") DayPairDto<BodyBatteryDayDto> bodyBattery
    ) {
    }

    public record ChatTurnDto(
            String role,
            String text
    ) {
    }

    public record CoachChatRequest(
            String question,
            List<ChatTurnDto> history,
            String model,
            DashboardResponse snapshot
    ) {
    }

    public record CoachChatResponse(
            String reply,
            String model,
            @JsonProperty("key_source") String keySource,
            @JsonProperty("context_date") String contextDate
    ) {
    }
}
