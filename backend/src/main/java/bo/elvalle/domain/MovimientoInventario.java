package bo.elvalle.domain;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

/** Extensión E7: cada cambio de stock queda registrado. cantidad lleva signo. */
@Entity
@Table(name = "movimientos_inventario")
public class MovimientoInventario {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "movimiento_id")
    private Long id;
    @Column(name = "fecha_hora")
    private LocalDateTime fechaHora;
    @Enumerated(EnumType.STRING)
    private TipoMovimiento tipo;
    private BigDecimal cantidad;
    @Column(name = "stock_resultante")
    private BigDecimal stockResultante;
    private String motivo;
    @Column(name = "insumo_id")
    private String insumoId;
    @Column(name = "pedido_id")
    private String pedidoId;
    @Column(name = "merma_id")
    private String mermaId;
    @Column(name = "usuario_id")
    private Integer usuarioId;

    public MovimientoInventario() {}

    public MovimientoInventario(LocalDateTime fechaHora, TipoMovimiento tipo, BigDecimal cantidad,
                                BigDecimal stockResultante, String motivo, String insumoId,
                                String pedidoId, String mermaId, Integer usuarioId) {
        this.fechaHora = fechaHora;
        this.tipo = tipo;
        this.cantidad = cantidad;
        this.stockResultante = stockResultante;
        this.motivo = motivo;
        this.insumoId = insumoId;
        this.pedidoId = pedidoId;
        this.mermaId = mermaId;
        this.usuarioId = usuarioId;
    }

    public Long getId() { return id; }
    public LocalDateTime getFechaHora() { return fechaHora; }
    public TipoMovimiento getTipo() { return tipo; }
    public BigDecimal getCantidad() { return cantidad; }
    public BigDecimal getStockResultante() { return stockResultante; }
    public String getMotivo() { return motivo; }
    public String getInsumoId() { return insumoId; }
    public String getPedidoId() { return pedidoId; }
    public String getMermaId() { return mermaId; }
    public Integer getUsuarioId() { return usuarioId; }
}
