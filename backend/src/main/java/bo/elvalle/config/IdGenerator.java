package bo.elvalle.config;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * Genera los identificadores VARCHAR del esquema original a partir de
 * secuencias de PostgreSQL (seguras ante solicitudes concurrentes).
 */
@Component
public class IdGenerator {
    private final JdbcTemplate jdbc;

    public IdGenerator(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** Número correlativo de pedido: "101", "102", ... */
    public String nextPedidoId() {
        return String.valueOf(next("seq_pedido"));
    }

    public String nextMermaId() {
        return "MER-%06d".formatted(next("seq_merma"));
    }

    public String nextPrecioHistoricoId() {
        return "PH-%06d".formatted(next("seq_precio_historico"));
    }

    private long next(String sequence) {
        Long value = jdbc.queryForObject("select nextval('" + sequence + "')", Long.class);
        if (value == null) {
            throw new IllegalStateException("Secuencia sin valor: " + sequence);
        }
        return value;
    }
}
