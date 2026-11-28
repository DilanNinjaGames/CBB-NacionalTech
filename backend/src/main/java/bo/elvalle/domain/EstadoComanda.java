package bo.elvalle.domain;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;

/**
 * Estado de una comanda. Flujo estrictamente hacia adelante:
 * PENDIENTE -> EN_PREPARACION -> LISTO. LISTO es terminal.
 */
public enum EstadoComanda {
    PENDIENTE, EN_PREPARACION, LISTO;

    /** Siguiente estado permitido, o {@code null} si la comanda ya está completada. */
    public EstadoComanda next() {
        return switch (this) {
            case PENDIENTE -> EN_PREPARACION;
            case EN_PREPARACION -> LISTO;
            case LISTO -> null;
        };
    }

    @JsonValue
    public String json() {
        return Enums.json(this);
    }

    @JsonCreator
    public static EstadoComanda from(String value) {
        return Enums.parse(EstadoComanda.class, value);
    }
}
