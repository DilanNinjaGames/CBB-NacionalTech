package bo.elvalle.domain;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;

/** Estado de revisión de un indicador de riesgo. */
public enum EstadoRevision {
    PENDIENTE, EN_REVISION, ATENDIDO, DESCARTADO;

    @JsonValue
    public String json() {
        return Enums.json(this);
    }

    @JsonCreator
    public static EstadoRevision from(String value) {
        return Enums.parse(EstadoRevision.class, value);
    }
}
