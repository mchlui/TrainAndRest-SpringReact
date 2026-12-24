package hk.trainandrest.client;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import hk.trainandrest.model.ApiDtos.ChatTurnDto;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.RestClient;

import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

/**
 * Client for Google Gemini API (generateContent).
 * Uses x-goog-api-key header so API keys never appear in request URLs or logs.
 */
@Component
public class GeminiApiClient {

    private static final String BASE_URL = "https://generativelanguage.googleapis.com/v1beta/models/";
    private static final Pattern SAFE_MODEL_PATTERN = Pattern.compile("^[a-zA-Z0-9._-]{2,80}$");

    private final ObjectMapper objectMapper;
    private final RestClient restClient;

    public GeminiApiClient(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(12));
        factory.setReadTimeout(Duration.ofSeconds(45));
        this.restClient = RestClient.builder()
                .requestFactory(factory)
                .build();
    }

    public String generateCoachReply(
            String apiKey,
            String model,
            String systemInstruction,
            List<ChatTurnDto> history,
            String userQuestion
    ) {
        if (apiKey == null || apiKey.isBlank()) {
            throw new IllegalArgumentException("未設定 Gemini API Key，請先於右上角「API Key 設定」填入你嘅 Google Gemini API Key。");
        }
        String safeModel = (model != null && SAFE_MODEL_PATTERN.matcher(model.trim()).matches())
                ? model.trim()
                : "gemini-3.5-flash-lite";

        List<Map<String, Object>> contents = new ArrayList<>();
        if (history != null) {
            int start = Math.max(0, history.size() - 10);
            for (int i = start; i < history.size(); i++) {
                ChatTurnDto turn = history.get(i);
                if (turn == null || turn.text() == null || turn.text().isBlank()) {
                    continue;
                }
                String geminiRole = "assistant".equalsIgnoreCase(turn.role()) || "model".equalsIgnoreCase(turn.role())
                        ? "model"
                        : "user";
                contents.add(Map.of(
                        "role", geminiRole,
                        "parts", List.of(Map.of("text", turn.text().trim()))
                ));
            }
        }
        contents.add(Map.of(
                "role", "user",
                "parts", List.of(Map.of("text", userQuestion.trim()))
        ));

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("systemInstruction", Map.of(
                "parts", List.of(Map.of("text", systemInstruction))
        ));
        body.put("contents", contents);
        body.put("generationConfig", Map.of(
                "temperature", 0.65,
                "maxOutputTokens", 1024
        ));

        String url = BASE_URL + safeModel + ":generateContent";
        try {
            String raw = restClient.post()
                    .uri(url)
                    .header("x-goog-api-key", apiKey.trim())
                    .contentType(MediaType.APPLICATION_JSON)
                    .accept(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .body(String.class);

            if (raw == null || raw.isBlank()) {
                throw new IllegalStateException("Gemini API 回傳空白內容，請稍後再試。");
            }
            JsonNode root = objectMapper.readTree(raw);
            JsonNode candidates = root.path("candidates");
            if (!candidates.isArray() || candidates.isEmpty()) {
                String blockReason = root.path("promptFeedback").path("blockReason").asText("");
                if (!blockReason.isEmpty()) {
                    throw new IllegalStateException("Gemini 未能回覆此問題（原因：" + blockReason + "）。");
                }
                throw new IllegalStateException("Gemini 未有產生回覆內容，請換個問法再試。");
            }

            JsonNode parts = candidates.get(0).path("content").path("parts");
            StringBuilder sb = new StringBuilder();
            if (parts.isArray()) {
                for (JsonNode p : parts) {
                    if (p.hasNonNull("text")) {
                        if (!sb.isEmpty()) sb.append("\n");
                        sb.append(p.get("text").asText());
                    }
                }
            }
            String reply = sb.toString().trim();
            if (reply.isEmpty()) {
                throw new IllegalStateException("Gemini 未有回傳文字建議，請稍後再試。");
            }
            return reply;
        } catch (HttpStatusCodeException ex) {
            int status = ex.getStatusCode().value();
            String apiErr = extractGeminiErrorMessage(ex.getResponseBodyAsString());
            if (status == 400 || status == 401 || status == 403) {
                throw new IllegalArgumentException(
                        "Gemini API Key 無效或權限不足（HTTP " + status + "）"
                                + (apiErr.isEmpty() ? "" : "：" + apiErr)
                );
            }
            if (status == 429) {
                throw new IllegalStateException("Gemini API 請求過頻或已達免費額度上限（HTTP 429），請稍後再試。");
            }
            throw new IllegalStateException(
                    "Gemini API 呼叫失敗（HTTP " + status + "）"
                            + (apiErr.isEmpty() ? "" : "：" + apiErr)
            );
        } catch (IllegalArgumentException | IllegalStateException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new IllegalStateException("連接 Gemini API 失敗：" + ex.getMessage());
        }
    }

    private String extractGeminiErrorMessage(String raw) {
        if (raw == null || raw.isBlank()) {
            return "";
        }
        try {
            JsonNode node = objectMapper.readTree(raw);
            String msg = node.path("error").path("message").asText("");
            if (!msg.isBlank()) {
                return msg.length() > 160 ? msg.substring(0, 160) + "…" : msg;
            }
        } catch (Exception ignored) {
        }
        return "";
    }
}
