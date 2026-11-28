package bo.elvalle.security;

import bo.elvalle.error.ErrorResponse;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.DisabledException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.access.AccessDeniedHandler;
import org.springframework.stereotype.Component;

/**
 * Respuestas JSON para errores de autenticación (401) y autorización (403),
 * con códigos que el frontend usa para mostrar el mensaje adecuado.
 */
@Component
public class JsonSecurityHandlers {
    private final ObjectMapper mapper;

    public JsonSecurityHandlers(ObjectMapper mapper) {
        this.mapper = mapper;
    }

    public AuthenticationEntryPoint entryPoint() {
        return (request, response, ex) -> {
            boolean hasToken = request.getHeader("Authorization") != null;
            ErrorResponse body;
            if (findCause(ex, DisabledException.class)) {
                body = ErrorResponse.of(401, "USER_INACTIVE", "Tu cuenta está desactivada. Contacta al administrador.");
            } else if (isExpired(ex)) {
                body = ErrorResponse.of(401, "SESSION_EXPIRED", "Tu sesión venció. Vuelve a iniciar sesión.");
            } else if (hasToken) {
                body = ErrorResponse.of(401, "INVALID_SESSION", "La sesión no es válida. Vuelve a iniciar sesión.");
            } else {
                body = ErrorResponse.of(401, "UNAUTHENTICATED", "Inicia sesión para continuar.");
            }
            write(response, body);
        };
    }

    public AccessDeniedHandler accessDeniedHandler() {
        return (request, response, ex) ->
                write(response, ErrorResponse.of(403, "FORBIDDEN", "Tu rol no tiene permiso para esta acción."));
    }

    private void write(HttpServletResponse response, ErrorResponse body) throws IOException {
        response.setStatus(body.status());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding("UTF-8");
        mapper.writeValue(response.getOutputStream(), body);
    }

    private static boolean isExpired(AuthenticationException ex) {
        for (Throwable t = ex; t != null; t = t.getCause()) {
            String message = t.getMessage();
            if (message != null && message.toLowerCase().contains("expired")) {
                return true;
            }
        }
        return false;
    }

    private static boolean findCause(Throwable ex, Class<? extends Throwable> type) {
        for (Throwable t = ex; t != null; t = t.getCause()) {
            if (type.isInstance(t)) {
                return true;
            }
        }
        return false;
    }
}
