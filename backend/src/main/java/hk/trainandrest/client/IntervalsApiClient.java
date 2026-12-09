package hk.trainandrest.client;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import hk.trainandrest.config.DashboardProperties;
import hk.trainandrest.security.ReadOnlyHttpGuard;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.RestClient;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.ArrayList;
import java.util.Base64;
import java.util.Comparator;
import java.util.List;

/**
 * Strictly read-only client for Intervals.icu Personal API (only GET requests).
 */
@Component
public class IntervalsApiClient {

    private static final String BASE_URL = "https://intervals.icu/api/v1";
    private static final String USER_AGENT =
            "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

    public record IntervalsRawBundle(
            boolean ok,
            String error,
            String timezone,
            String today,
            String yesterday,
            String oldest,
            JsonNode profile,
            List<JsonNode> wellness,
            List<JsonNode> activities
    ) {
        public static IntervalsRawBundle error(String msg, String defaultTz) {
            ZoneId tz = resolveZone(defaultTz);
            LocalDate today = ZonedDateTime.now(tz).toLocalDate();
            return new IntervalsRawBundle(
                    false,
                    msg,
                    tz.getId(),
                    today.toString(),
                    today.minusDays(1).toString(),
                    today.minusDays(2).toString(),
                    null,
                    List.of(),
                    List.of()
            );
        }
    }

    private final DashboardProperties properties;
    private final ObjectMapper objectMapper;
    private final RestClient restClient;

    public IntervalsApiClient(DashboardProperties properties, ObjectMapper objectMapper) {
        this.properties = properties;
        this.objectMapper = objectMapper;
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(12));
        factory.setReadTimeout(Duration.ofSeconds(22));
        this.restClient = RestClient.builder()
                .requestFactory(factory)
                .requestInterceptor(new ReadOnlyHttpGuard())
                .build();
    }

    public IntervalsRawBundle fetchBundle(String apiKey, int daysBack) {
        if (apiKey == null || apiKey.isBlank()) {
            return IntervalsRawBundle.error("未設定 INTERVALS_ICU_API_KEY", properties.getTimezone());
        }

        String basic = Base64.getEncoder()
                .encodeToString(("API_KEY:" + apiKey.trim()).getBytes(StandardCharsets.UTF_8));
        String authHeader = "Basic " + basic;

        JsonNode profile;
        try {
            String rawProfile = getJsonString(BASE_URL + "/athlete/0", authHeader);
            profile = objectMapper.readTree(rawProfile);
        } catch (HttpStatusCodeException ex) {
            return IntervalsRawBundle.error("Intervals.icu 認證失敗 (HTTP " + ex.getStatusCode().value() + ")", properties.getTimezone());
        } catch (Exception ex) {
            return IntervalsRawBundle.error("Intervals.icu 連線失敗: " + ex.getMessage(), properties.getTimezone());
        }

        String profileTz = profile != null && profile.hasNonNull("timezone")
                ? profile.get("timezone").asText()
                : properties.getTimezone();
        ZoneId tz = resolveZone(properties.getTimezone().isBlank() ? profileTz : properties.getTimezone());

        LocalDate today = ZonedDateTime.now(tz).toLocalDate();
        LocalDate yesterday = today.minusDays(1);
        LocalDate oldest = today.minusDays(Math.max(2, daysBack));

        List<JsonNode> wellnessList = new ArrayList<>();
        try {
            String rawWellness = getJsonString(
                    BASE_URL + "/athlete/0/wellness?oldest=" + oldest + "&newest=" + today,
                    authHeader
            );
            JsonNode wTree = objectMapper.readTree(rawWellness);
            if (wTree != null && wTree.isArray()) {
                wTree.forEach(wellnessList::add);
            }
        } catch (Exception ignored) {
        }

        List<JsonNode> actsSummary = fetchActivitiesRange(yesterday.toString(), today.toString(), authHeader);
        if (actsSummary.isEmpty()) {
            actsSummary = fetchActivitiesRange(oldest.toString(), today.toString(), authHeader);
        }

        actsSummary.sort(Comparator.comparing(
                (JsonNode n) -> n.path("start_date_local").asText("")
        ).reversed());

        List<JsonNode> details = new ArrayList<>();
        for (int i = 0; i < Math.min(3, actsSummary.size()); i++) {
            JsonNode item = actsSummary.get(i);
            String id = item.path("id").asText("");
            if (id.isEmpty()) {
                continue;
            }
            try {
                String encodedId = URLEncoder.encode(id, StandardCharsets.UTF_8);
                String rawDetail = getJsonString(BASE_URL + "/activity/" + encodedId + "?intervals=true", authHeader);
                JsonNode detailNode = objectMapper.readTree(rawDetail);
                details.add(detailNode != null && detailNode.isObject() ? detailNode : item);
            } catch (Exception ex) {
                details.add(item);
            }
        }

        return new IntervalsRawBundle(
                true,
                null,
                tz.getId(),
                today.toString(),
                yesterday.toString(),
                oldest.toString(),
                profile,
                wellnessList,
                details
        );
    }

    private List<JsonNode> fetchActivitiesRange(String oldest, String newest, String authHeader) {
        List<JsonNode> out = new ArrayList<>();
        try {
            String raw = getJsonString(
                    BASE_URL + "/athlete/0/activities?oldest=" + oldest + "&newest=" + newest,
                    authHeader
            );
            JsonNode arr = objectMapper.readTree(raw);
            if (arr != null && arr.isArray()) {
                for (JsonNode n : arr) {
                    if (n.isObject() && !n.path("id").asText("").isEmpty()) {
                        out.add(n);
                    }
                }
            }
        } catch (Exception ignored) {
        }
        return out;
    }

    private String getJsonString(String url, String authHeader) {
        return restClient.get()
                .uri(url)
                .header("Authorization", authHeader)
                .header("User-Agent", USER_AGENT)
                .accept(MediaType.APPLICATION_JSON)
                .retrieve()
                .body(String.class);
    }

    public static ZoneId resolveZone(String tzName) {
        try {
            return (tzName != null && !tzName.isBlank())
                    ? ZoneId.of(tzName.trim())
                    : ZoneId.of("Asia/Hong_Kong");
        } catch (Exception e) {
            return ZoneId.of("Asia/Hong_Kong");
        }
    }
}
