package bo.elvalle.domain;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;

/** Modalidad del pedido. */
public enum Modalidad {
    MESA, PARA_LLEVAR;

    @JsonValue
    public String json() {
        return Enums.json(this);
    }

    @JsonCreator
    public static Modalidad from(String value) {
        return Enums.parse(Modalidad.class, value);
    }
}
