package hk.trainandrest.config;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Contact;
import io.swagger.v3.oas.models.info.Info;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class OpenApiConfig {

    @Bean
    public OpenAPI trainAndRestOpenApi() {
        return new OpenAPI()
                .info(new Info()
                        .title("TrainAndRest — Intervals.icu × Garmin 訓練及恢復 RESTful API")
                        .version("1.0.0")
                        .description("嚴格只讀（Read-Only）雙源運動與恢復分析 RESTful API。" +
                                "支援用家透過 Request Header 自攜個人 API Key（X-Intervals-Api-Key / X-Garmin-Api-Key），" +
                                "後端零落盤、零快取他人數據。")
                        .contact(new Contact().name("TrainAndRest")));
    }
}
