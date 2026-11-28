package bo.elvalle.domain;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "alertas_stock")
public class AlertaStock {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "alerta_id")
    private Integer id;
    @Column(name = "fecha_alerta")
    private LocalDateTime fechaAlerta;
    @Column(name = "stock_registrado")
    private BigDecimal stockRegistrado;
    @Enumerated(EnumType.STRING)
    private EstadoAlerta estado = EstadoAlerta.ACTIVA;
    @Column(name = "insumo_id")
    private String insumoId;

    public AlertaStock() {}

    public AlertaStock(LocalDateTime fechaAlerta, BigDecimal stockRegistrado, String insumoId) {
        this.fechaAlerta = fechaAlerta;
        this.stockRegistrado = stockRegistrado;
        this.insumoId = insumoId;
    }

    public Integer getId() { return id; }
    public LocalDateTime getFechaAlerta() { return fechaAlerta; }
    public BigDecimal getStockRegistrado() { return stockRegistrado; }
    public EstadoAlerta getEstado() { return estado; }
    public void setEstado(EstadoAlerta estado) { this.estado = estado; }
    public String getInsumoId() { return insumoId; }
}
