package bo.elvalle;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

@SpringBootApplication
@ConfigurationPropertiesScan
public class ElValleApplication {
    public static void main(String[] args) {
        SpringApplication.run(ElValleApplication.class, args);
    }
}
