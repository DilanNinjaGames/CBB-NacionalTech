package bo.elvalle.domain;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;

/** Unidad de medida del insumo (columna insumo.unidad_medicion). */
public enum UnidadMedicion {
    G, ML, UNID;

    @JsonValue
    public String json() {
        return Enums.json(this);
    }

    @JsonCreator
    public static UnidadMedicion from(String value) {
        return Enums.parse(UnidadMedicion.class, value);
    }
}
