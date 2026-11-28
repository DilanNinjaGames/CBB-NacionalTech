package bo.elvalle.domain;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;

/** Tipo de movimiento de inventario. VENTA solo lo genera el registro de pedidos. */
public enum TipoMovimiento {
    VENTA, ENTRADA, AJUSTE_SALIDA, MERMA;

    @JsonValue
    public String json() {
        return Enums.json(this);
    }

    @JsonCreator
    public static TipoMovimiento from(String value) {
        return Enums.parse(TipoMovimiento.class, value);
    }
}
