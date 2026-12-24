package hk.trainandrest.client;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import hk.trainandrest.security.ReadOnlyHttpGuard;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.RestClient;

import java.time.Duration;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Strictly read-only client for Garmin Connect Personal API recovery and activity telemetry.
 */
@Component
public class GarminApiClient {

    private static final String USER_AGENT =
            "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

    public record GarminRawBundle(
            boolean ok,
            String error,
            String host,
            Map<String, JsonNode> payloads
    ) {
        public static GarminRawBundle error(String msg) {
            return new GarminRawBundle(false, msg, null, Map.of());
        }

        public JsonNode get(String key) {
            return payloads != null ? payloads.get(key) : null;
        }
    }

    private final GarminTokenManager tokenManager;
    private final ObjectMapper objectMapper;
    private final RestClient restClient;

    public GarminApiClient(GarminTokenManager tokenManager, ObjectMapper objectMapper) {
        this.tokenManager = tokenManager;
        this.objectMapper = objectMapper;
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(12));
        factory.setReadTimeout(Duration.ofSeconds(22));
        this.restClient = RestClient.builder()
                .requestFactory(factory)
                .requestInterceptor(new ReadOnlyHttpGuard())
                .build();
    }

    public GarminRawBundle fetchBundle(String apiKey, String yesterday, String today) {
        if (apiKey == null || apiKey.isBlank()) {
            return GarminRawBundle.error("未設定 GARMIN_PERSONAL_API_KEY");
        }

        GarminTokenManager.TokenResolution res = tokenManager.resolveToken(apiKey.trim(), false);
        if (!res.isOk()) {
            return GarminRawBundle.error(res.error());
        }

        String[] tokenHolder = {res.jwt()};
        String[] hostHolder = {res.host()};
        String rangeStart = resolveRangeStart(yesterday, today, 6);

        Map<String, String> endpoints = new LinkedHashMap<>();
        endpoints.put("daily_summaries", "/usersummary-service/v2/dailysummaries?startDate=" + rangeStart + "&endDate=" + today);
        endpoints.put("sleep_today", "/sleep-service/sleep/dailySleep?date=" + today);
        endpoints.put("sleep_yesterday", "/sleep-service/sleep/dailySleep?date=" + yesterday);
        endpoints.put("body_battery", "/wellness-service/wellness/bodyBattery/reports/daily?startDate=" + yesterday + "&endDate=" + today);
        endpoints.put("hrv_today", "/hrv-service/hrv/" + today);
        endpoints.put("hrv_yesterday", "/hrv-service/hrv/" + yesterday);
        endpoints.put("stress", "/usersummary-service/stats/stress/daily/" + rangeStart + "/" + today);
        endpoints.put("spo2_today", "/wellness-service/wellness/daily/spo2acclimation/" + today);
        endpoints.put("spo2_yesterday", "/wellness-service/wellness/daily/spo2acclimation/" + yesterday);
        endpoints.put("vo2_max", "/metrics-service/metrics/maxmet/daily/" + rangeStart + "/" + today);
        endpoints.put("training_readiness", "/metrics-service/metrics/trainingreadiness/" + today);
        endpoints.put("fitness_age", "/fitnessage-service/fitnessage/v2/" + today);
        endpoints.put("heart_rate_today", "/wellness-service/wellness/dailyHeartRate?date=" + today);
        endpoints.put("activities", "/activitylist-service/activities/search/activities?start=0&limit=10&startDate=" + yesterday + "&endDate=" + today);

        Map<String, JsonNode> results = new LinkedHashMap<>();
        for (Map.Entry<String, String> entry : endpoints.entrySet()) {
            JsonNode node = fetchEndpointWithRetry(apiKey.trim(), tokenHolder, hostHolder, entry.getValue());
            if (node != null) {
                results.put(entry.getKey(), node);
            }
        }

        return new GarminRawBundle(true, null, hostHolder[0], results);
    }

    private JsonNode fetchEndpointWithRetry(
            String apiKey,
            String[] tokenHolder,
            String[] hostHolder,
            String path
    ) {
        try {
            return executeGet(hostHolder[0] + path, tokenHolder[0]);
        } catch (HttpStatusCodeException ex) {
            if (ex.getStatusCode().value() == HttpStatus.UNAUTHORIZED.value()) {
                GarminTokenManager.TokenResolution refreshed = tokenManager.resolveToken(apiKey, true);
                if (refreshed.isOk()) {
                    tokenHolder[0] = refreshed.jwt();
                    hostHolder[0] = refreshed.host();
                    try {
                        return executeGet(hostHolder[0] + path, tokenHolder[0]);
                    } catch (Exception ignored) {
                    }
                }
            }
            return null;
        } catch (Exception ex) {
            return null;
        }
    }

    static String resolveRangeStart(String yesterday, String today, int daysBack) {
        try {
            if (today != null && !today.isBlank()) {
                return LocalDate.parse(today.trim()).minusDays(Math.max(1, daysBack)).toString();
            }
        } catch (Exception ignored) {
        }
        return yesterday;
    }

    private JsonNode executeGet(String url, String jwt) throws Exception {
        String raw = restClient.get()
                .uri(url)
                .header("Authorization", "Bearer " + jwt)
                .header("User-Agent", USER_AGENT)
                .accept(MediaType.APPLICATION_JSON)
                .retrieve()
                .body(String.class);
        if (raw == null || raw.isBlank()) {
            return null;
        }
        return objectMapper.readTree(raw);
    }
}
