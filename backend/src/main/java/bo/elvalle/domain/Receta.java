package bo.elvalle.domain;

import jakarta.persistence.*;
import java.io.Serializable;
import java.math.BigDecimal;

/** Cantidad de un insumo por unidad vendida de un producto. */
@Entity
@Table(name = "recetas")
@IdClass(Receta.Key.class)
public class Receta {
    @Id
    @Column(name = "producto_id")
    private String productoId;
    @Id
    @Column(name = "insumo_id")
    private String insumoId;
    private BigDecimal cantidad;

    public String getProductoId() { return productoId; }
    public String getInsumoId() { return insumoId; }
    public BigDecimal getCantidad() { return cantidad; }

    public static class Key implements Serializable {
        private String productoId;
        private String insumoId;

        @Override
        public boolean equals(Object o) {
            return o instanceof Key k && java.util.Objects.equals(productoId, k.productoId)
                    && java.util.Objects.equals(insumoId, k.insumoId);
        }

        @Override
        public int hashCode() {
            return java.util.Objects.hash(productoId, insumoId);
        }
    }
}
