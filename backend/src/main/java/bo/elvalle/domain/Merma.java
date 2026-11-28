package bo.elvalle.domain;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;

@Entity
@Table(name = "mermas")
public class Merma {
    @Id
    @Column(name = "merma_id")
    private String id;
    private LocalDate fecha;
    @Column(name = "cantidad_perdida")
    private BigDecimal cantidadPerdida;
    private String motivo;
    @Column(name = "insumo_id")
    private String insumoId;

    public Merma() {}

    public Merma(String id, LocalDate fecha, BigDecimal cantidadPerdida, String motivo, String insumoId) {
        this.id = id;
        this.fecha = fecha;
        this.cantidadPerdida = cantidadPerdida;
        this.motivo = motivo;
        this.insumoId = insumoId;
    }

    public String getId() { return id; }
    public LocalDate getFecha() { return fecha; }
    public BigDecimal getCantidadPerdida() { return cantidadPerdida; }
    public String getMotivo() { return motivo; }
    public String getInsumoId() { return insumoId; }
}
