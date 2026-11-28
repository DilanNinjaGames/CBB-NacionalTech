package bo.elvalle.repository;

import bo.elvalle.domain.Rol;
import bo.elvalle.domain.Usuario;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UsuarioRepository extends JpaRepository<Usuario, Integer> {
    Optional<Usuario> findByUsername(String username);

    boolean existsByUsername(String username);

    boolean existsByEmail(String email);

    boolean existsByEmailAndIdNot(String email, Integer id);

    long countByRolAndActivoTrue(Rol rol);

    List<Usuario> findAllByOrderByNombreAsc();
}
