package hk.trainandrest;

import hk.trainandrest.config.DashboardProperties;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.EnableConfigurationProperties;

@SpringBootApplication
@EnableConfigurationProperties(DashboardProperties.class)
public class TrainAndRestApplication {

    public static void main(String[] args) {
        SpringApplication.run(TrainAndRestApplication.class, args);
    }
}
