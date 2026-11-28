package bo.elvalle.repository;

import bo.elvalle.domain.Receta;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RecetaRepository extends JpaRepository<Receta, Receta.Key> {
    List<Receta> findByProductoIdIn(Collection<String> productoIds);

    List<Receta> findByInsumoId(String insumoId);
}
