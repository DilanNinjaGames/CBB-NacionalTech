package bo.elvalle.service;

import bo.elvalle.domain.Usuario;
import bo.elvalle.dto.AuthDtos.LoginRequest;
import bo.elvalle.dto.AuthDtos.LoginResponse;
import bo.elvalle.dto.AuthDtos.UserDto;
import bo.elvalle.error.ApiException;
import bo.elvalle.repository.UsuarioRepository;
import bo.elvalle.security.AuthUser;
import bo.elvalle.security.JwtService;
import bo.elvalle.security.LoginAttemptService;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {
    private final UsuarioRepository users;
    private final PasswordEncoder encoder;
    private final JwtService jwt;
    private final LoginAttemptService attempts;
    /** Hash de referencia para igualar el tiempo de respuesta cuando el usuario no existe. */
    private final String dummyHash;

    public AuthService(UsuarioRepository users, PasswordEncoder encoder, JwtService jwt,
                       LoginAttemptService attempts) {
        this.users = users;
        this.encoder = encoder;
        this.jwt = jwt;
        this.attempts = attempts;
        this.dummyHash = encoder.encode(UUID.randomUUID().toString());
    }

    @Transactional(readOnly = true)
    public LoginResponse login(LoginRequest req, String clientIp) {
        String username = UserService.normalizeUsername(req.username());
        long blocked = attempts.secondsBlocked(username, clientIp);
        if (blocked > 0) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "TOO_MANY_ATTEMPTS",
                    "Demasiados intentos fallidos. Espera %d segundos e inténtalo de nuevo.".formatted(blocked));
        }
        Usuario user = users.findByUsername(username).orElse(null);
        boolean valid = user != null
                ? encoder.matches(req.password(), user.getPasswordHash())
                : encoder.matches(req.password(), dummyHash) && false;
        if (!valid) {
            attempts.failed(username, clientIp);
            throw new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS",
                    "Usuario o contraseña incorrectos.");
        }
        if (!user.isActivo()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "USER_INACTIVE",
                    "Tu cuenta está desactivada. Contacta al administrador.");
        }
        if (user.getRol() == null || !user.getRol().hasAppAccess()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "ROLE_WITHOUT_ACCESS",
                    "Tu cargo no tiene acceso a la aplicación.");
        }
        attempts.succeeded(username, clientIp);
        JwtService.Token token = jwt.issue(user);
        return new LoginResponse(token.value(), token.expiresAt(), UserService.toDto(user));
    }

    @Transactional(readOnly = true)
    public UserDto me(AuthUser principal) {
        return users.findById(principal.id()).map(UserService::toDto)
                .orElseThrow(() -> ApiException.notFound("Usuario no encontrado."));
    }
}
