package bo.elvalle.repository;

import bo.elvalle.domain.Proveedor;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ProveedorRepository extends JpaRepository<Proveedor, String> {
    List<Proveedor> findAllByOrderByIdAsc();
}
