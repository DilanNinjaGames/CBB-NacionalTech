package bo.elvalle.repository;

import bo.elvalle.domain.Producto;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ProductoRepository extends JpaRepository<Producto, String> {
    List<Producto> findAllByOrderByIdAsc();
}
