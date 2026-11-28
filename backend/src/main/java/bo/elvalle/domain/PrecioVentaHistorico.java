package bo.elvalle.domain;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

/** Extensión E8: historial de precios de VENTA. */
@Entity
@Table(name = "precios_venta_historicos")
public class PrecioVentaHistorico {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "registro_id")
    private Long id;
    @Column(name = "producto_id")
    private String productoId;
    @Column(name = "precio_anterior")
    private BigDecimal precioAnterior;
    @Column(name = "precio_nuevo")
    private BigDecimal precioNuevo;
    @Column(name = "registrado_en")
    private LocalDateTime registradoEn;
    @Column(name = "usuario_id")
    private Integer usuarioId;

    public PrecioVentaHistorico() {}

    public PrecioVentaHistorico(String productoId, BigDecimal precioAnterior, BigDecimal precioNuevo,
                                LocalDateTime registradoEn, Integer usuarioId) {
        this.productoId = productoId;
        this.precioAnterior = precioAnterior;
        this.precioNuevo = precioNuevo;
        this.registradoEn = registradoEn;
        this.usuarioId = usuarioId;
    }

    public Long getId() { return id; }
    public String getProductoId() { return productoId; }
    public BigDecimal getPrecioAnterior() { return precioAnterior; }
    public BigDecimal getPrecioNuevo() { return precioNuevo; }
    public LocalDateTime getRegistradoEn() { return registradoEn; }
    public Integer getUsuarioId() { return usuarioId; }
}
