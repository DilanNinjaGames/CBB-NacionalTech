package bo.elvalle.domain;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "pedidos")
public class Pedido {
    @Id
    @Column(name = "pedido_id")
    private String id;
    @Column(name = "fecha_hora")
    private LocalDateTime fechaHora;
    @Enumerated(EnumType.STRING)
    private Modalidad modalidad;
    @Enumerated(EnumType.STRING)
    private EstadoPedido estado = EstadoPedido.PENDIENTE;
    private BigDecimal total;
    @Column(name = "nombre_cliente")
    private String nombreCliente;
    @Column(name = "nit_cliente")
    private Long nitCliente;
    /** Extensión E4. */
    private String mesa;
    /** Extensión E4: costo de recetas + envases congelado al registrar. */
    @Column(name = "costo_total")
    private BigDecimal costoTotal;
    /** Extensión E4: usuario que registró el pedido. */
    @Column(name = "usuario_id")
    private Integer usuarioId;

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public LocalDateTime getFechaHora() { return fechaHora; }
    public void setFechaHora(LocalDateTime fechaHora) { this.fechaHora = fechaHora; }
    public Modalidad getModalidad() { return modalidad; }
    public void setModalidad(Modalidad modalidad) { this.modalidad = modalidad; }
    public EstadoPedido getEstado() { return estado; }
    public void setEstado(EstadoPedido estado) { this.estado = estado; }
    public BigDecimal getTotal() { return total; }
    public void setTotal(BigDecimal total) { this.total = total; }
    public String getNombreCliente() { return nombreCliente; }
    public void setNombreCliente(String nombreCliente) { this.nombreCliente = nombreCliente; }
    public Long getNitCliente() { return nitCliente; }
    public void setNitCliente(Long nitCliente) { this.nitCliente = nitCliente; }
    public String getMesa() { return mesa; }
    public void setMesa(String mesa) { this.mesa = mesa; }
    public BigDecimal getCostoTotal() { return costoTotal; }
    public void setCostoTotal(BigDecimal costoTotal) { this.costoTotal = costoTotal; }
    public Integer getUsuarioId() { return usuarioId; }
    public void setUsuarioId(Integer usuarioId) { this.usuarioId = usuarioId; }
}
