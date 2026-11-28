package bo.elvalle.domain;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;

/** Estado global del pedido, derivado de sus comandas. */
public enum EstadoPedido {
    PENDIENTE, EN_PREPARACION, LISTO, ENTREGADO, CANCELADO;

    @JsonValue
    public String json() {
        return Enums.json(this);
    }

    @JsonCreator
    public static EstadoPedido from(String value) {
        return Enums.parse(EstadoPedido.class, value);
    }
}
