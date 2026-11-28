package bo.elvalle.repository;

import bo.elvalle.domain.Insumo;
import jakarta.persistence.LockModeType;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface InsumoRepository extends JpaRepository<Insumo, String> {
    List<Insumo> findAllByOrderByIdAsc();

    /**
     * Bloquea las filas (SELECT ... FOR UPDATE) para que dos pedidos simultáneos
     * no descuenten el mismo stock. El orden fijo evita interbloqueos.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select i from Insumo i where i.id in :ids order by i.id")
    List<Insumo> findAllForUpdate(@Param("ids") Collection<String> ids);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select i from Insumo i where i.id = :id")
    Optional<Insumo> findForUpdate(@Param("id") String id);
}
