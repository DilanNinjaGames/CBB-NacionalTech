package bo.elvalle.domain;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;

/** Área de preparación que recibe la comanda. */
public enum Area {
    COCINA, BARRA;

    @JsonValue
    public String json() {
        return Enums.json(this);
    }

    @JsonCreator
    public static Area from(String value) {
        return Enums.parse(Area.class, value);
    }
}
