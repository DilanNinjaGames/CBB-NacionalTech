package bo.elvalle.repository;

import bo.elvalle.domain.RevisionRiesgo;
import java.time.LocalDate;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RevisionRiesgoRepository extends JpaRepository<RevisionRiesgo, RevisionRiesgo.Key> {
    List<RevisionRiesgo> findByFecha(LocalDate fecha);
}
