package bo.elvalle.domain;

import jakarta.persistence.*;
import java.math.BigDecimal;

@Entity
@Table(name = "insumo")
public class Insumo {
    @Id
    @Column(name = "insumo_id")
    private String id;
    private String nombre;
    @Enumerated(EnumType.STRING)
    @Column(name = "unidad_medicion")
    private UnidadMedicion unidad;
    @Column(name = "costo_inicial_unitario")
    private BigDecimal costoInicialUnitario;
    @Column(name = "stock_inicial")
    private BigDecimal stockInicial;
    @Column(name = "stock_minimo")
    private BigDecimal stockMinimo;
    @Column(name = "proveedor_id")
    private String proveedorId;
    /** Extensión E2: existencia vigente. */
    @Column(name = "stock_actual")
    private BigDecimal stockActual;
    /** Extensión E2: costo de compra vigente por unidad. */
    @Column(name = "costo_unitario_actual")
    private BigDecimal costoUnitarioActual;

    public String getId() { return id; }
    public String getNombre() { return nombre; }
    public UnidadMedicion getUnidad() { return unidad; }
    public BigDecimal getCostoInicialUnitario() { return costoInicialUnitario; }
    public BigDecimal getStockInicial() { return stockInicial; }
    public BigDecimal getStockMinimo() { return stockMinimo; }
    public String getProveedorId() { return proveedorId; }
    public BigDecimal getStockActual() { return stockActual; }
    public void setStockActual(BigDecimal stockActual) { this.stockActual = stockActual; }
    public BigDecimal getCostoUnitarioActual() { return costoUnitarioActual; }
    public void setCostoUnitarioActual(BigDecimal costo) { this.costoUnitarioActual = costo; }
}
