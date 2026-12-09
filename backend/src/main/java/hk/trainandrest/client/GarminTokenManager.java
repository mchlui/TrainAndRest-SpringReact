package hk.trainandrest.client;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import hk.trainandrest.config.DashboardProperties;
import hk.trainandrest.security.ReadOnlyHttpGuard;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Thread-safe ephemeral in-memory JWT cache keyed by SHA-256 fingerprint of the Garmin API key.
 * Tokens never touch disk or logs.
 */
@Component
public class GarminTokenManager {

    public static final String GARMIN_GLOBAL_BASE_URL = "https://personal.connectapi.garmin.com";
    public static final String GARMIN_CN_BASE_URL = "https://personal.connectapi.garmin.cn";
    private static final String USER_AGENT =
            "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

    public record TokenResolution(String jwt, String host, String error) {
        public boolean isOk() {
            return jwt != null && !jwt.isBlank();
        }
    }

    private record CachedEntry(String jwt, long expEpochSec, String host) {
    }

    private final DashboardProperties properties;
    private final ObjectMapper objectMapper;
    private final RestClient restClient;
    private final Map<String, CachedEntry> cache = new ConcurrentHashMap<>();

    public GarminTokenManager(DashboardProperties properties, ObjectMapper objectMapper) {
        this.properties = properties;
        this.objectMapper = objectMapper;
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(12));
        factory.setReadTimeout(Duration.ofSeconds(20));
        this.restClient = RestClient.builder()
                .requestFactory(factory)
                .requestInterceptor(new ReadOnlyHttpGuard())
                .build();
    }

    public synchronized TokenResolution resolveToken(String apiKey, boolean forceRefresh) {
        String fingerprint = sha256Hex(apiKey);
        long now = Instant.now().getEpochSecond();
        CachedEntry existing = cache.get(fingerprint);
        if (!forceRefresh && existing != null && (existing.expEpochSec() - now) > 1800) {
            return new TokenResolution(existing.jwt(), existing.host(), null);
        }

        List<String> hosts = "cn".equals(properties.getGarminRegion())
                ? List.of(GARMIN_CN_BASE_URL, GARMIN_GLOBAL_BASE_URL)
                : List.of(GARMIN_GLOBAL_BASE_URL, GARMIN_CN_BASE_URL);

        for (String host : hosts) {
            try {
                String rawBody = restClient.post()
                        .uri(host + ReadOnlyHttpGuard.GARMIN_TOKEN_PATH)
                        .header("Authorization", "ApiKey " + apiKey)
                        .header("User-Agent", USER_AGENT)
                        .accept(MediaType.ALL)
                        .retrieve()
                        .body(String.class);

                String jwt = extractJwt(rawBody);
                if (jwt != null && !jwt.isBlank()) {
                    if (cache.size() >= 32) {
                        cache.clear();
                    }
                    cache.put(fingerprint, new CachedEntry(jwt, decodeExp(jwt), host));
                    return new TokenResolution(jwt, host, null);
                }
            } catch (Exception ignored) {
                // Try fallback region host
            }
        }
        return new TokenResolution(
                null,
                GARMIN_GLOBAL_BASE_URL,
                "Garmin Personal API 權杖換取失敗 (請檢查 Key 是否有效)"
        );
    }

    private String extractJwt(String rawBody) {
        if (rawBody == null) {
            return null;
        }
        String trimmed = rawBody.trim();
        if (trimmed.isEmpty()) {
            return null;
        }
        if (!trimmed.startsWith("{") && trimmed.length() > 20) {
            return trimmed;
        }
        try {
            JsonNode node = objectMapper.readTree(trimmed);
            if (node.hasNonNull("access_token")) return node.get("access_token").asText();
            if (node.hasNonNull("accessToken")) return node.get("accessToken").asText();
            if (node.hasNonNull("token")) return node.get("token").asText();
        } catch (Exception ignored) {
        }
        return null;
    }

    private long decodeExp(String jwt) {
        long fallback = Instant.now().getEpochSecond() + 3600;
        try {
            String[] parts = jwt.split("\\.");
            if (parts.length < 2) {
                return fallback;
            }
            byte[] decoded = Base64.getUrlDecoder().decode(parts[1]);
            JsonNode payload = objectMapper.readTree(decoded);
            if (payload.hasNonNull("exp")) {
                return payload.get("exp").asLong(fallback);
            }
        } catch (Exception ignored) {
        }
        return fallback;
    }

    private static String sha256Hex(String input) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(md.digest(input.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }
}
