package bo.elvalle.domain;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;

/** Estado de una alerta de stock. */
public enum EstadoAlerta {
    ACTIVA, RESUELTA;

    @JsonValue
    public String json() {
        return Enums.json(this);
    }

    @JsonCreator
    public static EstadoAlerta from(String value) {
        return Enums.parse(EstadoAlerta.class, value);
    }
}
