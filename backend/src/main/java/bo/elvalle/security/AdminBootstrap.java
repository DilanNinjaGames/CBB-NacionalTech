package bo.elvalle.security;

import bo.elvalle.config.AppProperties;
import bo.elvalle.domain.Rol;
import bo.elvalle.domain.Usuario;
import bo.elvalle.repository.UsuarioRepository;
import bo.elvalle.service.UserService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Crea el primer administrador SOLO si no existe ningún ADMIN activo y se
 * definieron las variables BOOTSTRAP_ADMIN_*. No hay credenciales en el código.
 * Si ya existe un administrador, las variables se ignoran y no se modifica nada.
 */
@Component
public class AdminBootstrap implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(AdminBootstrap.class);

    private final UsuarioRepository users;
    private final PasswordEncoder encoder;
    private final AppProperties.BootstrapAdmin config;

    public AdminBootstrap(UsuarioRepository users, PasswordEncoder encoder, AppProperties props) {
        this.users = users;
        this.encoder = encoder;
        this.config = props.bootstrapAdmin();
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        boolean configured = config != null && notBlank(config.username()) && notBlank(config.password());
        if (users.countByRolAndActivoTrue(Rol.ADMIN) > 0) {
            if (configured) {
                log.info("Ya existe un administrador activo; se ignoran las variables BOOTSTRAP_ADMIN_*. "
                        + "Puedes eliminarlas.");
            }
            return;
        }
        if (!configured) {
            log.warn("No hay ningún administrador activo. Define BOOTSTRAP_ADMIN_USERNAME, "
                    + "BOOTSTRAP_ADMIN_PASSWORD y BOOTSTRAP_ADMIN_EMAIL y reinicia el backend.");
            return;
        }
        String username = UserService.normalizeUsername(config.username());
        String email = config.email() == null ? "" : config.email().trim().toLowerCase();
        if (!username.matches(UserService.USERNAME_PATTERN)) {
            log.error("BOOTSTRAP_ADMIN_USERNAME inválido: usa 3-60 caracteres a-z, 0-9, punto, guion o guion bajo.");
            return;
        }
        if (!email.matches("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$")) {
            log.error("BOOTSTRAP_ADMIN_EMAIL inválido o vacío.");
            return;
        }
        if (config.password().length() < UserService.MIN_PASSWORD || config.password().length() > UserService.MAX_PASSWORD) {
            log.error("BOOTSTRAP_ADMIN_PASSWORD debe tener entre {} y {} caracteres.",
                    UserService.MIN_PASSWORD, UserService.MAX_PASSWORD);
            return;
        }
        if (users.existsByUsername(username) || users.existsByEmail(email)) {
            log.error("Ya existe un usuario con ese username o email; no se creó el administrador inicial.");
            return;
        }
        Usuario admin = new Usuario();
        admin.setNombre(notBlank(config.name()) ? config.name().trim() : "Administrador");
        admin.setUsername(username);
        admin.setEmail(email);
        admin.setPasswordHash(encoder.encode(config.password()));
        admin.setRol(Rol.ADMIN);
        admin.setActivo(true);
        users.save(admin);
        log.info("Administrador inicial «{}» creado. Elimina BOOTSTRAP_ADMIN_PASSWORD del entorno.", username);
    }

    private static boolean notBlank(String s) {
        return s != null && !s.isBlank();
    }
}
