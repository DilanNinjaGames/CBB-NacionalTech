package bo.elvalle.service;

import bo.elvalle.domain.Rol;
import bo.elvalle.domain.Usuario;
import bo.elvalle.dto.AuthDtos.CreateUserRequest;
import bo.elvalle.dto.AuthDtos.UpdateUserRequest;
import bo.elvalle.dto.AuthDtos.UserDto;
import bo.elvalle.error.ApiException;
import bo.elvalle.repository.UsuarioRepository;
import bo.elvalle.security.AuthUser;
import java.util.List;
import java.util.Locale;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Gestión de usuarios (solo ADMIN). No existe registro público.
 * Garantiza que siempre quede al menos un administrador activo.
 */
@Service
public class UserService {
    public static final String USERNAME_PATTERN = "^[a-z0-9._-]{3,60}$";
    public static final int MIN_PASSWORD = 8;
    public static final int MAX_PASSWORD = 72;

    private final UsuarioRepository users;
    private final PasswordEncoder encoder;

    public UserService(UsuarioRepository users, PasswordEncoder encoder) {
        this.users = users;
        this.encoder = encoder;
    }

    public static String normalizeUsername(String username) {
        return username == null ? "" : username.trim().toLowerCase(Locale.ROOT);
    }

    private static String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }

    public static UserDto toDto(Usuario u) {
        return new UserDto(u.getId(), u.getNombre(), u.getUsername(), u.getEmail(), u.getRol(), u.isActivo());
    }

    @Transactional(readOnly = true)
    public List<UserDto> list() {
        return users.findAllByOrderByNombreAsc().stream().map(UserService::toDto).toList();
    }

    @Transactional
    public UserDto create(CreateUserRequest req) {
        requireAppRole(req.role());
        String username = normalizeUsername(req.username());
        String email = normalizeEmail(req.email());
        if (users.existsByUsername(username)) {
            throw ApiException.conflict("USERNAME_TAKEN", "Ese username ya está registrado.");
        }
        if (users.existsByEmail(email)) {
            throw ApiException.conflict("EMAIL_TAKEN", "Ese email ya está registrado.");
        }
        Usuario u = new Usuario();
        u.setNombre(req.name().trim());
        u.setUsername(username);
        u.setEmail(email);
        u.setPasswordHash(encoder.encode(req.password()));
        u.setRol(req.role());
        u.setActivo(true);
        return toDto(users.save(u));
    }

    @Transactional
    public UserDto update(Integer id, UpdateUserRequest req, AuthUser actor) {
        requireAppRole(req.role());
        Usuario u = find(id);
        String email = normalizeEmail(req.email());
        if (users.existsByEmailAndIdNot(email, id)) {
            throw ApiException.conflict("EMAIL_TAKEN", "Ese email ya está registrado.");
        }
        if (u.getRol() == Rol.ADMIN && req.role() != Rol.ADMIN) {
            if (u.getId().equals(actor.id())) {
                throw ApiException.conflict("SELF_DEMOTION", "No puedes quitarte el rol de administrador.");
            }
            requireAnotherActiveAdmin(u);
        }
        u.setNombre(req.name().trim());
        u.setEmail(email);
        u.setRol(req.role());
        return toDto(u);
    }

    @Transactional
    public UserDto setActive(Integer id, boolean active, AuthUser actor) {
        Usuario u = find(id);
        if (!active) {
            if (u.getId().equals(actor.id())) {
                throw ApiException.conflict("SELF_DEACTIVATION", "No puedes desactivar tu propia cuenta.");
            }
            if (u.getRol() == Rol.ADMIN) {
                requireAnotherActiveAdmin(u);
            }
        }
        u.setActivo(active);
        return toDto(u);
    }

    @Transactional
    public void resetPassword(Integer id, String password) {
        find(id).setPasswordHash(encoder.encode(password));
    }

    private Usuario find(Integer id) {
        return users.findById(id).orElseThrow(() -> ApiException.notFound("Usuario no encontrado."));
    }

    private static void requireAppRole(Rol role) {
        if (role == null || !role.hasAppAccess()) {
            throw ApiException.badRequest("INVALID_ROLE", "Cargo inválido. Usa ADMIN, CAJERO, COCINA o BARRA.");
        }
    }

    private void requireAnotherActiveAdmin(Usuario target) {
        long activeAdmins = users.countByRolAndActivoTrue(Rol.ADMIN);
        long remaining = target.isActivo() ? activeAdmins - 1 : activeAdmins;
        if (remaining < 1) {
            throw ApiException.conflict("LAST_ADMIN", "Debe quedar al menos un administrador activo.");
        }
    }
}
