package hk.trainandrest.controller;

import hk.trainandrest.model.ApiDtos.ActivityDto;
import hk.trainandrest.model.ApiDtos.BodyBatteryDayDto;
import hk.trainandrest.model.ApiDtos.CoachChatRequest;
import hk.trainandrest.model.ApiDtos.CoachChatResponse;
import hk.trainandrest.model.ApiDtos.CoachingDto;
import hk.trainandrest.model.ApiDtos.DashboardResponse;
import hk.trainandrest.model.ApiDtos.DayPairDto;
import hk.trainandrest.model.ApiDtos.HrvSummaryDto;
import hk.trainandrest.model.ApiDtos.LoadTrendsResponse;
import hk.trainandrest.model.ApiDtos.RecoveryResourceResponse;
import hk.trainandrest.model.ApiDtos.SleepSummaryDto;
import hk.trainandrest.model.ApiDtos.TrainingCalendarResponse;
import hk.trainandrest.service.DashboardFacadeService;
import hk.trainandrest.service.GeminiCoachService;
import hk.trainandrest.service.TrainingCalendarService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Granular RESTful domain resource endpoints for Load, Workouts, Recovery (Sleep / HRV / Body Battery), and Coaching.
 */
@RestController
@RequestMapping("/api/v1")
@Tag(name = "3. Domain Resources", description = "細粒度 RESTful 資源端點（體能負荷、最新訓練、睡眠、HRV、Body Battery、廣東話教練建議）")
public class DomainResourcesController {

    private final DashboardFacadeService facadeService;
    private final GeminiCoachService geminiCoachService;
    private final TrainingCalendarService trainingCalendarService;

    public DomainResourcesController(
            DashboardFacadeService facadeService,
            GeminiCoachService geminiCoachService,
            TrainingCalendarService trainingCalendarService
    ) {
        this.facadeService = facadeService;
        this.geminiCoachService = geminiCoachService;
        this.trainingCalendarService = trainingCalendarService;
    }

    @GetMapping("/load/trends")
    @Operation(summary = "取得近七日體能負荷走勢（Fitness CTL / Fatigue ATL / Form TSB / ACWR）")
    public ResponseEntity<LoadTrendsResponse> getLoadTrends(
            @RequestParam(name = "refresh", defaultValue = "false") boolean refresh,
            @RequestParam(name = "anon", required = false) Boolean anon,
            @RequestParam(name = "token", required = false) String queryToken,
            @RequestHeader(name = "X-Access-Token", required = false) String headerToken,
            @RequestHeader(name = "X-Intervals-Api-Key", required = false) String intervalsKey,
            @RequestHeader(name = "X-Garmin-Api-Key", required = false) String garminKey
    ) {
        DashboardResponse d = facadeService.resolveDashboard(
                refresh, anon, queryToken, headerToken, intervalsKey, garminKey
        );
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(new LoadTrendsResponse(
                        d.meta(),
                        d.vitals().latest(),
                        d.vitals().previous(),
                        d.timeline()
                ));
    }

    @GetMapping("/activities/latest")
    @Operation(summary = "取得最近一次運動訓練拆解（心率區間、每公里分段、跑姿動態、雙源高程核對）")
    public ResponseEntity<ActivityDto> getLatestActivity(
            @RequestParam(name = "refresh", defaultValue = "false") boolean refresh,
            @RequestParam(name = "anon", required = false) Boolean anon,
            @RequestParam(name = "token", required = false) String queryToken,
            @RequestHeader(name = "X-Access-Token", required = false) String headerToken,
            @RequestHeader(name = "X-Intervals-Api-Key", required = false) String intervalsKey,
            @RequestHeader(name = "X-Garmin-Api-Key", required = false) String garminKey
    ) {
        DashboardResponse d = facadeService.resolveDashboard(
                refresh, anon, queryToken, headerToken, intervalsKey, garminKey
        );
        if (d.activity() == null) {
            return ResponseEntity.noContent().cacheControl(CacheControl.noStore()).build();
        }
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(d.activity());
    }

    @GetMapping("/recovery")
    @Operation(summary = "取得完整 Garmin 恢復指標（睡眠階段、HRV 基準帶、Body Battery 及全天壓力）")
    public ResponseEntity<RecoveryResourceResponse> getRecovery(
            @RequestParam(name = "refresh", defaultValue = "false") boolean refresh,
            @RequestParam(name = "anon", required = false) Boolean anon,
            @RequestParam(name = "token", required = false) String queryToken,
            @RequestHeader(name = "X-Access-Token", required = false) String headerToken,
            @RequestHeader(name = "X-Intervals-Api-Key", required = false) String intervalsKey,
            @RequestHeader(name = "X-Garmin-Api-Key", required = false) String garminKey
    ) {
        DashboardResponse d = facadeService.resolveDashboard(
                refresh, anon, queryToken, headerToken, intervalsKey, garminKey
        );
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(new RecoveryResourceResponse(
                        d.meta(), d.vitals(), d.hrv(), d.sleep(), d.bodyBattery()
                ));
    }

    @GetMapping("/recovery/sleep")
    @Operation(summary = "只取得昨晚及前晚深／淺／REM 睡眠階段數據")
    public ResponseEntity<DayPairDto<SleepSummaryDto>> getSleep(
            @RequestParam(name = "refresh", defaultValue = "false") boolean refresh,
            @RequestParam(name = "anon", required = false) Boolean anon,
            @RequestParam(name = "token", required = false) String queryToken,
            @RequestHeader(name = "X-Access-Token", required = false) String headerToken,
            @RequestHeader(name = "X-Intervals-Api-Key", required = false) String intervalsKey,
            @RequestHeader(name = "X-Garmin-Api-Key", required = false) String garminKey
    ) {
        DashboardResponse d = facadeService.resolveDashboard(
                refresh, anon, queryToken, headerToken, intervalsKey, garminKey
        );
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(d.sleep());
    }

    @GetMapping("/recovery/hrv")
    @Operation(summary = "只取得 HRV 平衡狀態同個人基準區間")
    public ResponseEntity<DayPairDto<HrvSummaryDto>> getHrv(
            @RequestParam(name = "refresh", defaultValue = "false") boolean refresh,
            @RequestParam(name = "anon", required = false) Boolean anon,
            @RequestParam(name = "token", required = false) String queryToken,
            @RequestHeader(name = "X-Access-Token", required = false) String headerToken,
            @RequestHeader(name = "X-Intervals-Api-Key", required = false) String intervalsKey,
            @RequestHeader(name = "X-Garmin-Api-Key", required = false) String garminKey
    ) {
        DashboardResponse d = facadeService.resolveDashboard(
                refresh, anon, queryToken, headerToken, intervalsKey, garminKey
        );
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(d.hrv());
    }

    @GetMapping("/recovery/body-battery")
    @Operation(summary = "只取得今日同尋日 Garmin Body Battery 電量時間序列")
    public ResponseEntity<DayPairDto<BodyBatteryDayDto>> getBodyBattery(
            @RequestParam(name = "refresh", defaultValue = "false") boolean refresh,
            @RequestParam(name = "anon", required = false) Boolean anon,
            @RequestParam(name = "token", required = false) String queryToken,
            @RequestHeader(name = "X-Access-Token", required = false) String headerToken,
            @RequestHeader(name = "X-Intervals-Api-Key", required = false) String intervalsKey,
            @RequestHeader(name = "X-Garmin-Api-Key", required = false) String garminKey
    ) {
        DashboardResponse d = facadeService.resolveDashboard(
                refresh, anon, queryToken, headerToken, intervalsKey, garminKey
        );
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(d.bodyBattery());
    }

    @GetMapping("/coaching/advice")
    @Operation(summary = "取得廣東話動態準備度評分及三大範疇教練建議")
    public ResponseEntity<CoachingDto> getCoachingAdvice(
            @RequestParam(name = "refresh", defaultValue = "false") boolean refresh,
            @RequestParam(name = "anon", required = false) Boolean anon,
            @RequestParam(name = "token", required = false) String queryToken,
            @RequestHeader(name = "X-Access-Token", required = false) String headerToken,
            @RequestHeader(name = "X-Intervals-Api-Key", required = false) String intervalsKey,
            @RequestHeader(name = "X-Garmin-Api-Key", required = false) String garminKey
    ) {
        DashboardResponse d = facadeService.resolveDashboard(
                refresh, anon, queryToken, headerToken, intervalsKey, garminKey
        );
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(d.coaching());
    }

    @PostMapping("/coaching/chat")
    @Operation(summary = "根據現況實時數據，經 Google Gemini API 進行廣東話 AI 教練對話問答")
    public ResponseEntity<CoachChatResponse> chatWithCoach(
            @RequestBody CoachChatRequest request,
            @RequestParam(name = "anon", required = false) Boolean anon,
            @RequestParam(name = "token", required = false) String queryToken,
            @RequestHeader(name = "X-Access-Token", required = false) String headerToken,
            @RequestHeader(name = "X-Intervals-Api-Key", required = false) String intervalsKey,
            @RequestHeader(name = "X-Garmin-Api-Key", required = false) String garminKey,
            @RequestHeader(name = "X-Gemini-Api-Key", required = false) String geminiKey
    ) {
        CoachChatResponse response = geminiCoachService.askCoach(
                request, anon, queryToken, headerToken, intervalsKey, garminKey, geminiKey
        );
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(response);
    }

    @GetMapping("/training/calendar")
    @Operation(summary = "取得歷年按年／月分類嘅跑步、游水、越野跑、單車總里數，以及 Intervals.icu 風格月曆訓練記錄（爬升優先採用 Garmin 氣壓計實測）")
    public ResponseEntity<TrainingCalendarResponse> getTrainingCalendar(
            @RequestParam(name = "year", required = false) Integer year,
            @RequestParam(name = "month", required = false) Integer month,
            @RequestParam(name = "include_history", defaultValue = "true") boolean includeHistory,
            @RequestParam(name = "refresh", defaultValue = "false") boolean refresh,
            @RequestParam(name = "anon", required = false) Boolean anon,
            @RequestParam(name = "token", required = false) String queryToken,
            @RequestHeader(name = "X-Access-Token", required = false) String headerToken,
            @RequestHeader(name = "X-Intervals-Api-Key", required = false) String intervalsKey,
            @RequestHeader(name = "X-Garmin-Api-Key", required = false) String garminKey
    ) {
        TrainingCalendarResponse payload = trainingCalendarService.resolveTrainingCalendar(
                year, month, includeHistory, refresh, anon, queryToken, headerToken, intervalsKey, garminKey
        );
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(payload);
    }
}
