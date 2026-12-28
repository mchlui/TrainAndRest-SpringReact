package hk.trainandrest.service;

import hk.trainandrest.client.GarminApiClient;
import hk.trainandrest.client.GarminApiClient.GarminRawBundle;
import hk.trainandrest.client.IntervalsApiClient;
import hk.trainandrest.client.IntervalsApiClient.IntervalsRawBundle;
import hk.trainandrest.config.DashboardProperties;
import hk.trainandrest.exception.KeysRequiredException;
import hk.trainandrest.exception.UnauthorizedPasscodeException;
import hk.trainandrest.model.ApiDtos.DashboardResponse;
import hk.trainandrest.model.ApiDtos.HealthResponse;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.time.LocalDate;

/**
 * Coordinates BYOK isolation, passcode verification, and short-TTL caching solely for server default keys.
 * User-supplied BYOK headers are never cached or logged on the server.
 */
@Service
public class DashboardFacadeService {

    private static final int TIMELINE_DAYS_BACK = 6;

    private record CachedBundles(IntervalsRawBundle iv, GarminRawBundle gm, long fetchedEpochSec) {
    }

    private final DashboardProperties properties;
    private final IntervalsApiClient intervalsClient;
    private final GarminApiClient garminClient;
    private final TelemetryAnalyzerService analyzerService;

    private CachedBundles serverCache;

    public DashboardFacadeService(
            DashboardProperties properties,
            IntervalsApiClient intervalsClient,
            GarminApiClient garminClient,
            TelemetryAnalyzerService analyzerService
    ) {
        this.properties = properties;
        this.intervalsClient = intervalsClient;
        this.garminClient = garminClient;
        this.analyzerService = analyzerService;
    }

    public HealthResponse getHealth() {
        boolean hasIv = !properties.getIntervalsApiKey().isEmpty();
        boolean hasGm = !properties.resolveServerGarminKey().isEmpty();
        boolean hasGemini = !properties.getGeminiApiKey().isEmpty();
        return new HealthResponse(
                "ok",
                true,
                true,
                hasIv || hasGm,
                hasIv,
                hasGm,
                hasGemini,
                !properties.getAccessToken().isEmpty()
        );
    }

    public DashboardResponse resolveDashboard(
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

        if (usingByok) {
            // Strictly isolate BYOK requests: never fall back to server keys and never store in server cache
            IntervalsRawBundle ivRaw = !byokIv.isEmpty()
                    ? intervalsClient.fetchBundle(byokIv, TIMELINE_DAYS_BACK)
                    : IntervalsRawBundle.error("未輸入 Intervals.icu API Key", properties.getTimezone());

            String today = ivRaw.today() != null ? ivRaw.today() : LocalDate.now().toString();
            String yesterday = ivRaw.yesterday() != null ? ivRaw.yesterday() : LocalDate.now().minusDays(1).toString();

            GarminRawBundle gmRaw = !byokGm.isEmpty()
                    ? garminClient.fetchBundle(byokGm, yesterday, today)
                    : GarminRawBundle.error("未輸入 Garmin Personal API Key");

            return analyzerService.buildDashboardPayload(ivRaw, gmRaw, useAnon, false, "browser_local");
        }

        String serverIv = properties.getIntervalsApiKey();
        String serverGm = properties.resolveServerGarminKey();
        if (serverIv.isEmpty() && serverGm.isEmpty()) {
            throw new KeysRequiredException(
                    "請點擊右上角「API Key 設定」輸入你嘅 Intervals.icu 或 Garmin Personal API Key（只會安全儲存喺你部機嘅瀏覽器）。"
            );
        }

        CachedResult serverRes = getOrFetchServerBundles(forceRefresh, serverIv, serverGm);
        return analyzerService.buildDashboardPayload(
                serverRes.iv(),
                serverRes.gm(),
                useAnon,
                serverRes.fromCache(),
                "server_env"
        );
    }

    private record CachedResult(IntervalsRawBundle iv, GarminRawBundle gm, boolean fromCache) {
    }

    public synchronized IntervalsRawBundle getFreshServerIntervalsCache() {
        long now = Instant.now().getEpochSecond();
        int ttl = properties.getCacheTtlSeconds();
        if (serverCache != null && serverCache.iv() != null && serverCache.iv().ok()
                && (now - serverCache.fetchedEpochSec()) < ttl) {
            return serverCache.iv();
        }
        return null;
    }

    private synchronized CachedResult getOrFetchServerBundles(boolean force, String serverIv, String serverGm) {
        long now = Instant.now().getEpochSecond();
        int ttl = properties.getCacheTtlSeconds();
        if (!force && serverCache != null && (now - serverCache.fetchedEpochSec()) < ttl) {
            return new CachedResult(serverCache.iv(), serverCache.gm(), true);
        }

        IntervalsRawBundle ivRaw = intervalsClient.fetchBundle(serverIv, TIMELINE_DAYS_BACK);
        String today = ivRaw.today() != null ? ivRaw.today() : LocalDate.now().toString();
        String yesterday = ivRaw.yesterday() != null ? ivRaw.yesterday() : LocalDate.now().minusDays(1).toString();
        GarminRawBundle gmRaw = garminClient.fetchBundle(serverGm, yesterday, today);

        serverCache = new CachedBundles(ivRaw, gmRaw, Instant.now().getEpochSecond());
        return new CachedResult(ivRaw, gmRaw, false);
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
}
