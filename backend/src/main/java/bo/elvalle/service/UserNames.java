package bo.elvalle.service;

import bo.elvalle.domain.Usuario;
import bo.elvalle.repository.UsuarioRepository;
import java.util.Collection;
import java.util.HashMap;
import java.util.Map;
import java.util.Objects;
import org.springframework.stereotype.Component;

/** Resuelve nombres de usuario para registros de auditoría (en una sola consulta). */
@Component
public class UserNames {
    private final UsuarioRepository users;

    public UserNames(UsuarioRepository users) {
        this.users = users;
    }

    public Map<Integer, String> of(Collection<Integer> ids) {
        Map<Integer, String> names = new HashMap<>();
        var distinct = ids.stream().filter(Objects::nonNull).distinct().toList();
        if (!distinct.isEmpty()) {
            for (Usuario u : users.findAllById(distinct)) {
                names.put(u.getId(), u.getNombre());
            }
        }
        return names;
    }
}
