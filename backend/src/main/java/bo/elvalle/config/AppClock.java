package bo.elvalle.config;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import org.springframework.stereotype.Component;

/**
 * Hora del negocio (America/La_Paz por defecto). Las fechas se guardan como
 * TIMESTAMP local de Bolivia y se exponen en la API con su desfase (-04:00).
 */
@Component
public class AppClock {
    private final ZoneId zone;
    private final Clock clock;

    public AppClock(AppProperties props) {
        this.zone = ZoneId.of(props.zone());
        this.clock = Clock.system(zone);
    }

    public LocalDateTime now() {
        return LocalDateTime.now(clock).withNano(0);
    }

    public LocalDate today() {
        return LocalDate.now(clock);
    }

    public OffsetDateTime offset(LocalDateTime local) {
        return local == null ? null : local.atZone(zone).toOffsetDateTime();
    }

    public ZoneId zone() {
        return zone;
    }
}
