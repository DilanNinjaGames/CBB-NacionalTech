package bo.elvalle.domain;

import jakarta.persistence.*;
import java.io.Serializable;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Objects;

/** Extensión E9: decisión del administrador sobre un indicador de riesgo, por día. */
@Entity
@Table(name = "revisiones_riesgo")
@IdClass(RevisionRiesgo.Key.class)
public class RevisionRiesgo {
    @Id
    private String clave;
    @Id
    private LocalDate fecha;
    @Enumerated(EnumType.STRING)
    private EstadoRevision estado;
    @Column(name = "usuario_id")
    private Integer usuarioId;
    @Column(name = "actualizado_en")
    private LocalDateTime actualizadoEn;

    public RevisionRiesgo() {}

    public RevisionRiesgo(String clave, LocalDate fecha) {
        this.clave = clave;
        this.fecha = fecha;
    }

    public String getClave() { return clave; }
    public LocalDate getFecha() { return fecha; }
    public EstadoRevision getEstado() { return estado; }
    public void setEstado(EstadoRevision estado) { this.estado = estado; }
    public Integer getUsuarioId() { return usuarioId; }
    public void setUsuarioId(Integer usuarioId) { this.usuarioId = usuarioId; }
    public LocalDateTime getActualizadoEn() { return actualizadoEn; }
    public void setActualizadoEn(LocalDateTime actualizadoEn) { this.actualizadoEn = actualizadoEn; }

    public static class Key implements Serializable {
        private String clave;
        private LocalDate fecha;

        public Key() {}

        public Key(String clave, LocalDate fecha) {
            this.clave = clave;
            this.fecha = fecha;
        }

        @Override
        public boolean equals(Object o) {
            return o instanceof Key k && Objects.equals(clave, k.clave) && Objects.equals(fecha, k.fecha);
        }

        @Override
        public int hashCode() {
            return Objects.hash(clave, fecha);
        }
    }
}
