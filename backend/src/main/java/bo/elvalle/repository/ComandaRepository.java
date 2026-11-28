package bo.elvalle.repository;

import bo.elvalle.domain.Area;
import bo.elvalle.domain.Comanda;
import jakarta.persistence.LockModeType;
import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ComandaRepository extends JpaRepository<Comanda, Comanda.Key> {
    List<Comanda> findByPedidoIdIn(Collection<String> pedidoIds);

    /** Comandas activas (de cualquier fecha) y las completadas desde {@code desde}. */
    @Query("""
            select c from Comanda c
            where c.area = :area
              and (c.estado <> bo.elvalle.domain.EstadoComanda.LISTO or c.actualizadoEn >= :desde)
            """)
    List<Comanda> findVisibles(@Param("area") Area area, @Param("desde") LocalDateTime desde);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from Comanda c where c.pedidoId = :pedidoId and c.area = :area")
    Optional<Comanda> findForUpdate(@Param("pedidoId") String pedidoId, @Param("area") Area area);
}
