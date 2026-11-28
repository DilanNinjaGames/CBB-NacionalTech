package bo.elvalle.repository;

import bo.elvalle.domain.Merma;
import java.util.List;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MermaRepository extends JpaRepository<Merma, String> {
    List<Merma> findAllByOrderByFechaDescIdDesc(Pageable page);
}
