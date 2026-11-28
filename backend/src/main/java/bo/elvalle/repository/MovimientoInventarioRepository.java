package bo.elvalle.repository;

import bo.elvalle.domain.MovimientoInventario;
import bo.elvalle.domain.TipoMovimiento;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface MovimientoInventarioRepository extends JpaRepository<MovimientoInventario, Long> {
    List<MovimientoInventario> findByTipoInOrderByFechaHoraDescIdDesc(
            Collection<TipoMovimiento> tipos, Pageable page);

    List<MovimientoInventario> findByFechaHoraGreaterThanEqualAndFechaHoraLessThan(
            LocalDateTime desde, LocalDateTime hasta);

    /** Suma con signo de todos los movimientos por insumo (para conciliar stock). */
    @Query("select m.insumoId as insumoId, sum(m.cantidad) as total from MovimientoInventario m group by m.insumoId")
    List<InsumoTotal> sumByInsumo();

    @Query("select coalesce(sum(m.cantidad), 0) from MovimientoInventario m where m.insumoId = :insumoId")
    BigDecimal sumForInsumo(@Param("insumoId") String insumoId);

    interface InsumoTotal {
        String getInsumoId();

        BigDecimal getTotal();
    }
}
