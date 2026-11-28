package bo.elvalle.domain;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;

/** Categoría del producto. Los envases se descuentan solo para PLATOS para llevar. */
public enum Categoria {
    PLATOS, BEBIDAS;

    @JsonValue
    public String json() {
        return Enums.json(this);
    }

    @JsonCreator
    public static Categoria from(String value) {
        return Enums.parse(Categoria.class, value);
    }
}
