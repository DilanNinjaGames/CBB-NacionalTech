package bo.elvalle.domain;

import jakarta.persistence.*;
import java.io.Serializable;
import java.time.LocalDateTime;
import java.util.Objects;

/** Extensión E6: parte del pedido que prepara un área (Cocina o Barra). */
@Entity
@Table(name = "comandas")
@IdClass(Comanda.Key.class)
public class Comanda {
    @Id
    @Column(name = "pedido_id")
    private String pedidoId;
    @Id
    @Enumerated(EnumType.STRING)
    private Area area;
    @Enumerated(EnumType.STRING)
    private EstadoComanda estado = EstadoComanda.PENDIENTE;
    @Column(name = "actualizado_en")
    private LocalDateTime actualizadoEn;

    public Comanda() {}

    public Comanda(String pedidoId, Area area, LocalDateTime actualizadoEn) {
        this.pedidoId = pedidoId;
        this.area = area;
        this.actualizadoEn = actualizadoEn;
    }

    public String getPedidoId() { return pedidoId; }
    public Area getArea() { return area; }
    public EstadoComanda getEstado() { return estado; }
    public void setEstado(EstadoComanda estado) { this.estado = estado; }
    public LocalDateTime getActualizadoEn() { return actualizadoEn; }
    public void setActualizadoEn(LocalDateTime actualizadoEn) { this.actualizadoEn = actualizadoEn; }

    public static class Key implements Serializable {
        private String pedidoId;
        private Area area;

        public Key() {}

        public Key(String pedidoId, Area area) {
            this.pedidoId = pedidoId;
            this.area = area;
        }

        @Override
        public boolean equals(Object o) {
            return o instanceof Key k && Objects.equals(pedidoId, k.pedidoId) && area == k.area;
        }

        @Override
        public int hashCode() {
            return Objects.hash(pedidoId, area);
        }
    }
}
