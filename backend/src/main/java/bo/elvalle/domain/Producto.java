package bo.elvalle.domain;

import jakarta.persistence.*;
import java.math.BigDecimal;

@Entity
@Table(name = "productos")
public class Producto {
    @Id
    @Column(name = "producto_id")
    private String id;
    private String nombre;
    @Enumerated(EnumType.STRING)
    private Categoria categoria;
    @Enumerated(EnumType.STRING)
    private Area area;
    /** Precio de VENTA. Solo cambia por decisión del administrador. */
    @Column(name = "precio_venta")
    private BigDecimal precioVenta;
    /** Costo de receta con los precios de compra vigentes. */
    @Column(name = "costo_base")
    private BigDecimal costoBase;
    @Column(name = "margen_bruto")
    private BigDecimal margenBruto;

    public String getId() { return id; }
    public String getNombre() { return nombre; }
    public Categoria getCategoria() { return categoria; }
    public Area getArea() { return area; }
    public BigDecimal getPrecioVenta() { return precioVenta; }
    public void setPrecioVenta(BigDecimal precioVenta) { this.precioVenta = precioVenta; }
    public BigDecimal getCostoBase() { return costoBase; }
    public void setCostoBase(BigDecimal costoBase) { this.costoBase = costoBase; }
    public BigDecimal getMargenBruto() { return margenBruto; }
    public void setMargenBruto(BigDecimal margenBruto) { this.margenBruto = margenBruto; }
}
