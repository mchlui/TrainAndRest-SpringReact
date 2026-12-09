package hk.trainandrest.security;

import org.springframework.http.HttpMethod;
import org.springframework.http.HttpRequest;
import org.springframework.http.client.ClientHttpRequestExecution;
import org.springframework.http.client.ClientHttpRequestInterceptor;
import org.springframework.http.client.ClientHttpResponse;

import java.io.IOException;
import java.net.URI;

/**
 * Transport-level safety lock guaranteeing 100% read-only upstream communication.
 * Blocks PUT, DELETE, PATCH, and all POST requests except Garmin's official
 * Personal API short-lived read-only token exchange endpoint.
 */
public final class ReadOnlyHttpGuard implements ClientHttpRequestInterceptor {

    public static final String GARMIN_TOKEN_PATH =
            "/personalapitoken-service/personal-api/personal-api-key/token";

    public static void verifyAllowed(String method, URI uri) {
        if (method == null || uri == null) {
            throw new IllegalArgumentException("HTTP method and URI must not be null.");
        }
        String upper = method.toUpperCase();
        if ("GET".equals(upper)) {
            return;
        }
        if ("POST".equals(upper)) {
            String path = uri.getPath() != null ? uri.getPath() : "";
            if (path.endsWith(GARMIN_TOKEN_PATH)) {
                return;
            }
            throw new SecurityException(
                    "POST is strictly restricted to Garmin Personal API token exchange: " + uri);
        }
        throw new SecurityException("Disallowed upstream HTTP method (strict read-only lock): " + upper);
    }

    @Override
    public ClientHttpResponse intercept(
            HttpRequest request,
            byte[] body,
            ClientHttpRequestExecution execution
    ) throws IOException {
        HttpMethod method = request.getMethod();
        verifyAllowed(method != null ? method.name() : "", request.getURI());
        return execution.execute(request, body);
    }
}
