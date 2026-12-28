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
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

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
            List<JsonNode> activities,
            JsonNode paceCurves,
            Map<String, JsonNode> pbActivities,
            List<JsonNode> historyActivities
    ) {
        public IntervalsRawBundle(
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
            this(ok, error, timezone, today, yesterday, oldest, profile, wellness, activities, null, Map.of(), List.of());
        }

        public IntervalsRawBundle(
                boolean ok,
                String error,
                String timezone,
                String today,
                String yesterday,
                String oldest,
                JsonNode profile,
                List<JsonNode> wellness,
                List<JsonNode> activities,
                JsonNode paceCurves
        ) {
            this(ok, error, timezone, today, yesterday, oldest, profile, wellness, activities, paceCurves, Map.of(), List.of());
        }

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
                    List.of(),
                    null,
                    Map.of(),
                    List.of()
            );
        }
    }

    public record IntervalsCalendarRangeBundle(
            boolean ok,
            String error,
            String timezone,
            String today,
            List<JsonNode> wellness,
            List<JsonNode> monthActivities,
            List<JsonNode> historyActivities
    ) {
        public static IntervalsCalendarRangeBundle error(String msg, String defaultTz) {
            ZoneId tz = resolveZone(defaultTz);
            LocalDate today = ZonedDateTime.now(tz).toLocalDate();
            return new IntervalsCalendarRangeBundle(
                    false, msg, tz.getId(), today.toString(), List.of(), List.of(), List.of()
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

        JsonNode paceCurves = fetchRunningPaceCurves(today, authHeader);
        Map<String, JsonNode> pbActivities = fetchMissingPbActivityDetails(paceCurves, authHeader);
        List<JsonNode> historyActivities = fetchCompactActivityHistory(today, authHeader);

        return new IntervalsRawBundle(
                true,
                null,
                tz.getId(),
                today.toString(),
                yesterday.toString(),
                oldest.toString(),
                profile,
                wellnessList,
                details,
                paceCurves,
                pbActivities,
                historyActivities
        );
    }

    /**
     * Fetches strictly read-only calendar range data (wellness + detailed activities for the calendar grid)
     * and optionally full multi-year compact activity history for monthly/yearly mileage summaries.
     */
    public IntervalsCalendarRangeBundle fetchCalendarRange(
            String apiKey,
            LocalDate gridStart,
            LocalDate gridEnd,
            boolean includeHistory,
            String knownTimezone
    ) {
        if (apiKey == null || apiKey.isBlank()) {
            return IntervalsCalendarRangeBundle.error("未設定 INTERVALS_ICU_API_KEY", properties.getTimezone());
        }

        String basic = Base64.getEncoder()
                .encodeToString(("API_KEY:" + apiKey.trim()).getBytes(StandardCharsets.UTF_8));
        String authHeader = "Basic " + basic;

        String tzName = (knownTimezone != null && !knownTimezone.isBlank())
                ? knownTimezone
                : properties.getTimezone();

        if (tzName == null || tzName.isBlank()) {
            try {
                String rawProfile = getJsonString(BASE_URL + "/athlete/0", authHeader);
                JsonNode profile = objectMapper.readTree(rawProfile);
                if (profile != null && profile.hasNonNull("timezone")) {
                    tzName = profile.get("timezone").asText();
                }
            } catch (HttpStatusCodeException ex) {
                return IntervalsCalendarRangeBundle.error(
                        "Intervals.icu 認證失敗 (HTTP " + ex.getStatusCode().value() + ")",
                        properties.getTimezone()
                );
            } catch (Exception ex) {
                return IntervalsCalendarRangeBundle.error(
                        "Intervals.icu 連線失敗: " + ex.getMessage(),
                        properties.getTimezone()
                );
            }
        }

        ZoneId tz = resolveZone(tzName);
        LocalDate today = ZonedDateTime.now(tz).toLocalDate();

        List<JsonNode> wellnessList = new ArrayList<>();
        try {
            String rawWellness = getJsonString(
                    BASE_URL + "/athlete/0/wellness?oldest=" + gridStart + "&newest=" + gridEnd,
                    authHeader
            );
            JsonNode wTree = objectMapper.readTree(rawWellness);
            if (wTree != null && wTree.isArray()) {
                wTree.forEach(wellnessList::add);
            }
        } catch (HttpStatusCodeException ex) {
            return IntervalsCalendarRangeBundle.error(
                    "Intervals.icu 認證失敗 (HTTP " + ex.getStatusCode().value() + ")",
                    tz.getId()
            );
        } catch (Exception ex) {
            return IntervalsCalendarRangeBundle.error(
                    "Intervals.icu 連線失敗: " + ex.getMessage(),
                    tz.getId()
            );
        }

        List<JsonNode> monthActs = fetchActivitiesRange(gridStart.toString(), gridEnd.toString(), authHeader);
        List<JsonNode> historyActs = includeHistory
                ? fetchCompactActivityHistory(today, authHeader)
                : List.of();

        return new IntervalsCalendarRangeBundle(
                true,
                null,
                tz.getId(),
                today.toString(),
                wellnessList,
                monthActs,
                historyActs
        );
    }

    private Map<String, JsonNode> fetchMissingPbActivityDetails(JsonNode paceCurves, String authHeader) {
        Map<String, JsonNode> out = new LinkedHashMap<>();
        if (paceCurves == null || !paceCurves.isObject()) {
            return out;
        }
        JsonNode listNode = paceCurves.get("list");
        if (listNode == null || !listNode.isArray() || listNode.isEmpty()) {
            return out;
        }
        JsonNode curve = listNode.get(0);
        for (JsonNode c : listNode) {
            if ("all".equalsIgnoreCase(c.path("id").asText(""))) {
                curve = c;
                break;
            }
        }
        JsonNode dists = curve.get("distance");
        JsonNode actIds = curve.get("activity_id");
        JsonNode actsMap = paceCurves.get("activities");
        if (dists == null || !dists.isArray() || actIds == null || !actIds.isArray()) {
            return out;
        }

        double[][] targets = {{10000.0, 120.0}, {21097.5, 180.0}, {42195.0, 300.0}};
        int len = Math.min(dists.size(), actIds.size());
        Set<String> neededIds = new LinkedHashSet<>();

        for (double[] t : targets) {
            int bestIdx = -1;
            double bestDiff = Double.MAX_VALUE;
            for (int i = 0; i < len; i++) {
                double d = dists.get(i).asDouble(-1);
                double diff = Math.abs(d - t[0]);
                if (d > 0 && diff <= t[1] && diff < bestDiff) {
                    bestDiff = diff;
                    bestIdx = i;
                }
            }
            if (bestIdx >= 0) {
                String actId = actIds.get(bestIdx).asText("");
                if (!actId.isEmpty()) {
                    JsonNode existing = (actsMap != null && actsMap.isObject()) ? actsMap.get(actId) : null;
                    boolean hasTiming = existing != null
                            && existing.hasNonNull("distance")
                            && (existing.hasNonNull("recording_time") || existing.hasNonNull("elapsed_time"));
                    if (!hasTiming) {
                        neededIds.add(actId);
                    }
                }
            }
        }

        for (String actId : neededIds) {
            try {
                String encodedId = URLEncoder.encode(actId, StandardCharsets.UTF_8);
                String raw = getJsonString(BASE_URL + "/activity/" + encodedId, authHeader);
                if (raw != null && !raw.isBlank()) {
                    JsonNode node = objectMapper.readTree(raw);
                    if (node != null && node.isObject()) {
                        out.put(actId, node);
                    }
                }
            } catch (Exception ignored) {
            }
        }
        return out;
    }

    private JsonNode fetchRunningPaceCurves(LocalDate today, String authHeader) {
        try {
            String raw = getJsonString(
                    BASE_URL + "/athlete/0/pace-curves?type=Run&curves=all&gap=false",
                    authHeader
            );
            if (raw != null && !raw.isBlank()) {
                JsonNode tree = objectMapper.readTree(raw);
                if (tree != null && !tree.isNull() && !tree.isEmpty()) {
                    return tree;
                }
            }
        } catch (Exception ignored) {
        }
        try {
            String raw = getJsonString(
                    BASE_URL + "/athlete/0/activity-pace-curves?oldest=2015-01-01T00:00:00&newest="
                            + today + "T23:59:59&distances=10000,21097,42195&gap=false",
                    authHeader
            );
            if (raw != null && !raw.isBlank()) {
                return objectMapper.readTree(raw);
            }
        } catch (Exception ignored) {
        }
        return null;
    }

    private List<JsonNode> fetchCompactActivityHistory(LocalDate today, String authHeader) {
        String fields = "id,type,name,start_date_local,distance,elapsed_time,recording_time,moving_time,icu_training_load,total_elevation_gain";
        List<JsonNode> out = fetchActivitiesRangeWithFields("2015-01-01", today.toString(), fields, authHeader);
        if (!out.isEmpty()) {
            return out;
        }
        return fetchActivitiesRange(today.minusYears(3).toString(), today.toString(), authHeader);
    }

    private List<JsonNode> fetchActivitiesRangeWithFields(String oldest, String newest, String fields, String authHeader) {
        List<JsonNode> out = new ArrayList<>();
        try {
            String raw = getJsonString(
                    BASE_URL + "/athlete/0/activities?oldest=" + oldest + "&newest=" + newest + "&fields=" + fields,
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
