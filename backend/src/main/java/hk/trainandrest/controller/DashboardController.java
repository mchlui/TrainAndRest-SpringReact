package hk.trainandrest.controller;

import hk.trainandrest.model.ApiDtos.DashboardResponse;
import hk.trainandrest.service.DashboardFacadeService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/dashboard")
@Tag(name = "2. Aggregated Dashboard", description = "完整雙源（Intervals.icu × Garmin）訓練及恢復聚合端點")
public class DashboardController {

    private final DashboardFacadeService facadeService;

    public DashboardController(DashboardFacadeService facadeService) {
        this.facadeService = facadeService;
    }

    @GetMapping
    @Operation(summary = "取得完整訓練同恢復儀表板數據（支援 BYOK Header 零落盤模式）")
    public ResponseEntity<DashboardResponse> getDashboard(
            @Parameter(description = "強制略過快取，即時拉取最新上游 API")
            @RequestParam(name = "refresh", defaultValue = "false") boolean refresh,
            @Parameter(description = "匿名分享模式（隱藏姓名、實際年齡及訓練地點名稱）")
            @RequestParam(name = "anon", required = false) Boolean anon,
            @RequestParam(name = "token", required = false) String queryToken,
            @RequestHeader(name = "X-Access-Token", required = false) String headerToken,
            @Parameter(description = "用家自攜 Intervals.icu API Key（不落盤、不快取）")
            @RequestHeader(name = "X-Intervals-Api-Key", required = false) String intervalsKey,
            @Parameter(description = "用家自攜 Garmin Personal API Key（不落盤、不快取）")
            @RequestHeader(name = "X-Garmin-Api-Key", required = false) String garminKey
    ) {
        DashboardResponse payload = facadeService.resolveDashboard(
                refresh, anon, queryToken, headerToken, intervalsKey, garminKey
        );
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(payload);
    }
}
