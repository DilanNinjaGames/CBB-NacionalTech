package bo.elvalle.repository;

import bo.elvalle.domain.AlertaStock;
import bo.elvalle.domain.EstadoAlerta;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AlertaStockRepository extends JpaRepository<AlertaStock, Integer> {
    List<AlertaStock> findByInsumoIdAndEstado(String insumoId, EstadoAlerta estado);

    List<AlertaStock> findByEstadoOrderByFechaAlertaDesc(EstadoAlerta estado);
}
