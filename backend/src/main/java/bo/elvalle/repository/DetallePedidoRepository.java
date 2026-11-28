package bo.elvalle.repository;

import bo.elvalle.domain.DetallePedido;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DetallePedidoRepository extends JpaRepository<DetallePedido, Integer> {
    List<DetallePedido> findByPedidoIdInOrderByIdAsc(Collection<String> pedidoIds);
}
