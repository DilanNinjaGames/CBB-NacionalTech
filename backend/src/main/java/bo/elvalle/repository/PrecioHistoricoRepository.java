package bo.elvalle.repository;

import bo.elvalle.domain.PrecioHistorico;
import java.time.LocalDate;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface PrecioHistoricoRepository extends JpaRepository<PrecioHistorico, String> {
    @Query("select p from PrecioHistorico p order by p.fecha desc, p.registradoEn desc nulls last, p.id desc")
    List<PrecioHistorico> findAllRecientes();

    @Query("""
            select p from PrecioHistorico p where p.fecha >= :desde
            order by p.fecha desc, p.registradoEn desc nulls last, p.id desc
            """)
    List<PrecioHistorico> findDesde(@Param("desde") LocalDate desde);
}
