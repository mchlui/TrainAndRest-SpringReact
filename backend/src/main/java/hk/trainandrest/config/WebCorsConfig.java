package hk.trainandrest.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class WebCorsConfig implements WebMvcConfigurer {

    private final DashboardProperties properties;

    public WebCorsConfig(DashboardProperties properties) {
        this.properties = properties;
    }

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        String[] patterns = properties.resolveAllowedOriginPatterns().toArray(String[]::new);
        registry.addMapping("/api/**")
                .allowedOriginPatterns(patterns)
                .allowedMethods("GET", "POST", "OPTIONS")
                .allowedHeaders(
                        "Accept",
                        "Content-Type",
                        "X-Intervals-Api-Key",
                        "X-Garmin-Api-Key",
                        "X-Gemini-Api-Key",
                        "X-Access-Token"
                )
                .maxAge(3600);
    }
}
