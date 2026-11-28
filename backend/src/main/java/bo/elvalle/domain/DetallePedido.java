package bo.elvalle.domain;

import jakarta.persistence.*;
import java.math.BigDecimal;

@Entity
@Table(name = "detalle_pedido")
public class DetallePedido {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "detalle_id")
    private Integer id;
    private int cantidad;
    @Column(name = "precio_unitario")
    private BigDecimal precioUnitario;
    private BigDecimal subtotal;
    @Column(name = "pedido_id")
    private String pedidoId;
    @Column(name = "producto_id")
    private String productoId;
    /** Extensión E5: costo de receta unitario congelado al registrar. */
    @Column(name = "costo_unitario")
    private BigDecimal costoUnitario;

    public DetallePedido() {}

    public DetallePedido(String pedidoId, String productoId, int cantidad, BigDecimal precioUnitario,
                         BigDecimal subtotal, BigDecimal costoUnitario) {
        this.pedidoId = pedidoId;
        this.productoId = productoId;
        this.cantidad = cantidad;
        this.precioUnitario = precioUnitario;
        this.subtotal = subtotal;
        this.costoUnitario = costoUnitario;
    }

    public Integer getId() { return id; }
    public int getCantidad() { return cantidad; }
    public BigDecimal getPrecioUnitario() { return precioUnitario; }
    public BigDecimal getSubtotal() { return subtotal; }
    public String getPedidoId() { return pedidoId; }
    public String getProductoId() { return productoId; }
    public BigDecimal getCostoUnitario() { return costoUnitario; }
}
