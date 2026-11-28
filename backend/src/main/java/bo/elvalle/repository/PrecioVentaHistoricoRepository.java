package bo.elvalle.repository;

import bo.elvalle.domain.PrecioVentaHistorico;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PrecioVentaHistoricoRepository extends JpaRepository<PrecioVentaHistorico, Long> {
    List<PrecioVentaHistorico> findAllByOrderByRegistradoEnDescIdDesc();
}
