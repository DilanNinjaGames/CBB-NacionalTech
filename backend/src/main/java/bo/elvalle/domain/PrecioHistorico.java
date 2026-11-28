package bo.elvalle.domain;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

/** Historial de precios de COMPRA de insumos. */
@Entity
@Table(name = "precios_historicos")
public class PrecioHistorico {
    @Id
    @Column(name = "registro_id")
    private String id;
    private LocalDate fecha;
    @Column(name = "precio_unitario")
    private BigDecimal precioUnitario;
    private String observacion;
    @Column(name = "insumo_id")
    private String insumoId;
    /** Extensión E3. */
    @Column(name = "precio_anterior")
    private BigDecimal precioAnterior;
    /** Extensión E3. */
    @Column(name = "registrado_en")
    private LocalDateTime registradoEn;

    public PrecioHistorico() {}

    public PrecioHistorico(String id, LocalDate fecha, BigDecimal precioUnitario, String observacion,
                           String insumoId, BigDecimal precioAnterior, LocalDateTime registradoEn) {
        this.id = id;
        this.fecha = fecha;
        this.precioUnitario = precioUnitario;
        this.observacion = observacion;
        this.insumoId = insumoId;
        this.precioAnterior = precioAnterior;
        this.registradoEn = registradoEn;
    }

    public String getId() { return id; }
    public LocalDate getFecha() { return fecha; }
    public BigDecimal getPrecioUnitario() { return precioUnitario; }
    public String getObservacion() { return observacion; }
    public String getInsumoId() { return insumoId; }
    public BigDecimal getPrecioAnterior() { return precioAnterior; }
    public LocalDateTime getRegistradoEn() { return registradoEn; }
}
