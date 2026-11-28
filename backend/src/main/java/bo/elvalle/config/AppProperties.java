package bo.elvalle.config;

import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;

/** Propiedades «elvalle.*» de application.yml (los secretos llegan por variables de entorno). */
@ConfigurationProperties(prefix = "elvalle")
public record AppProperties(
        String zone,
        String packagingIngredientId,
        Cors cors,
        Security security,
        BootstrapAdmin bootstrapAdmin) {

    public record Cors(List<String> allowedOrigins) {}

    public record Security(String jwtSecret, long jwtTtlMinutes) {}

    public record BootstrapAdmin(String username, String password, String email, String name) {}
}
