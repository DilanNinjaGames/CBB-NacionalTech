package bo.elvalle.repository;

import bo.elvalle.domain.Pedido;
import java.time.LocalDateTime;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PedidoRepository extends JpaRepository<Pedido, String> {
    /** Pedidos en [desde, hasta). */
    List<Pedido> findByFechaHoraGreaterThanEqualAndFechaHoraLessThanOrderByFechaHoraAsc(
            LocalDateTime desde, LocalDateTime hasta);
}
