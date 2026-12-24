package hk.trainandrest.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.Arrays;
import java.util.List;

@ConfigurationProperties(prefix = "dashboard")
public class DashboardProperties {

    private String intervalsApiKey = "";
    private String garminPersonalApiKey = "";
    private String garminConnectPersonalKey = "";
    private String geminiApiKey = "";
    private String geminiModel = "gemini-3.5-flash-lite";
    private String garminRegion = "global";
    private String timezone = "Asia/Hong_Kong";
    private boolean defaultAnonymous = false;
    private String accessToken = "";
    private int cacheTtlSeconds = 120;
    private String allowedOrigins = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000,https://*.run.app";

    public String getIntervalsApiKey() {
        return intervalsApiKey != null ? intervalsApiKey.trim() : "";
    }

    public void setIntervalsApiKey(String intervalsApiKey) {
        this.intervalsApiKey = intervalsApiKey;
    }

    public String getGarminPersonalApiKey() {
        return garminPersonalApiKey != null ? garminPersonalApiKey.trim() : "";
    }

    public void setGarminPersonalApiKey(String garminPersonalApiKey) {
        this.garminPersonalApiKey = garminPersonalApiKey;
    }

    public String getGarminConnectPersonalKey() {
        return garminConnectPersonalKey != null ? garminConnectPersonalKey.trim() : "";
    }

    public void setGarminConnectPersonalKey(String garminConnectPersonalKey) {
        this.garminConnectPersonalKey = garminConnectPersonalKey;
    }

    public String getGeminiApiKey() {
        return geminiApiKey != null ? geminiApiKey.trim() : "";
    }

    public void setGeminiApiKey(String geminiApiKey) {
        this.geminiApiKey = geminiApiKey;
    }

    public String getGeminiModel() {
        return (geminiModel != null && !geminiModel.isBlank()) ? geminiModel.trim() : "gemini-3.5-flash-lite";
    }

    public void setGeminiModel(String geminiModel) {
        this.geminiModel = geminiModel;
    }

    /**
     * Prefer GARMIN_CONNECT_PERSONAL_KEY if it contains a real JWT/API key dot separator,
     * falling back to GARMIN_PERSONAL_API_KEY.
     */
    public String resolveServerGarminKey() {
        String direct = getGarminConnectPersonalKey();
        String personal = getGarminPersonalApiKey();
        if (!direct.isEmpty() && direct.contains(".")) {
            return direct;
        }
        if (!personal.isEmpty() && personal.contains(".")) {
            return personal;
        }
        if (!direct.isEmpty()) {
            return direct;
        }
        return personal;
    }

    public String getGarminRegion() {
        return garminRegion != null ? garminRegion.trim().toLowerCase() : "global";
    }

    public void setGarminRegion(String garminRegion) {
        this.garminRegion = garminRegion;
    }

    public String getTimezone() {
        return (timezone != null && !timezone.isBlank()) ? timezone.trim() : "Asia/Hong_Kong";
    }

    public void setTimezone(String timezone) {
        this.timezone = timezone;
    }

    public boolean isDefaultAnonymous() {
        return defaultAnonymous;
    }

    public void setDefaultAnonymous(boolean defaultAnonymous) {
        this.defaultAnonymous = defaultAnonymous;
    }

    public String getAccessToken() {
        return accessToken != null ? accessToken.trim() : "";
    }

    public void setAccessToken(String accessToken) {
        this.accessToken = accessToken;
    }

    public int getCacheTtlSeconds() {
        return Math.max(0, cacheTtlSeconds);
    }

    public void setCacheTtlSeconds(int cacheTtlSeconds) {
        this.cacheTtlSeconds = cacheTtlSeconds;
    }

    public String getAllowedOrigins() {
        return allowedOrigins;
    }

    public void setAllowedOrigins(String allowedOrigins) {
        this.allowedOrigins = allowedOrigins;
    }

    public List<String> resolveAllowedOriginPatterns() {
        if (allowedOrigins == null || allowedOrigins.isBlank()) {
            return List.of("http://localhost:*", "http://127.0.0.1:*");
        }
        return Arrays.stream(allowedOrigins.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .toList();
    }
}
