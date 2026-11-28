package bo.elvalle.controller;

import bo.elvalle.dto.AuthDtos.LoginRequest;
import bo.elvalle.dto.AuthDtos.LoginResponse;
import bo.elvalle.dto.AuthDtos.UserDto;
import bo.elvalle.security.AuthUser;
import bo.elvalle.service.AuthService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.Map;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class AuthController {
    private final AuthService auth;

    public AuthController(AuthService auth) {
        this.auth = auth;
    }

    /** Público. No existe registro: las cuentas las crea un ADMIN. */
    @PostMapping("/api/auth/login")
    public LoginResponse login(@Valid @RequestBody LoginRequest req, HttpServletRequest http) {
        return auth.login(req, http.getRemoteAddr());
    }

    @GetMapping("/api/auth/me")
    public UserDto me(@AuthenticationPrincipal AuthUser user) {
        return auth.me(user);
    }

    @GetMapping("/api/health")
    public Map<String, String> health() {
        return Map.of("status", "ok");
    }
}
