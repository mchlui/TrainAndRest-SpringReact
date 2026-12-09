package hk.trainandrest.controller;

import hk.trainandrest.model.ApiDtos.HealthResponse;
import hk.trainandrest.service.DashboardFacadeService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/health")
@Tag(name = "1. System Health", description = "系統狀態、嚴格只讀鎖及伺服器預設 Key 狀態檢查")
public class HealthController {

    private final DashboardFacadeService facadeService;

    public HealthController(DashboardFacadeService facadeService) {
        this.facadeService = facadeService;
    }

    @GetMapping
    @Operation(summary = "查詢 API 健康狀態同只讀安全鎖")
    public ResponseEntity<HealthResponse> getHealth() {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(facadeService.getHealth());
    }
}
