package bo.elvalle.dto;

import bo.elvalle.domain.Rol;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Instant;

/** DTO de autenticación y gestión de usuarios. Ninguno expone password_hash. */
public final class AuthDtos {
    private AuthDtos() {}

    public record LoginRequest(
            @NotBlank(message = "Ingresa tu usuario.") @Size(max = 60) String username,
            @NotBlank(message = "Ingresa tu contraseña.") @Size(max = 72) String password) {}

    public record LoginResponse(String token, Instant expiresAt, UserDto user) {}

    public record UserDto(Integer id, String name, String username, String email, Rol role, boolean active) {}

    public record CreateUserRequest(
            @NotBlank(message = "El nombre es obligatorio.") @Size(max = 120, message = "Nombre demasiado largo.")
            String name,
            @NotBlank(message = "El username es obligatorio.")
            @Pattern(regexp = "^[A-Za-z0-9._-]{3,60}$",
                    message = "El username debe tener 3 a 60 caracteres: letras, números, punto, guion o guion bajo.")
            String username,
            @NotBlank(message = "El email es obligatorio.") @Email(message = "Email inválido.")
            @Size(max = 150) String email,
            @NotBlank(message = "La contraseña inicial es obligatoria.")
            @Size(min = 8, max = 72, message = "La contraseña debe tener entre 8 y 72 caracteres.")
            String password,
            @NotNull(message = "Selecciona un cargo.") Rol role) {}

    public record UpdateUserRequest(
            @NotBlank(message = "El nombre es obligatorio.") @Size(max = 120) String name,
            @NotBlank(message = "El email es obligatorio.") @Email(message = "Email inválido.")
            @Size(max = 150) String email,
            @NotNull(message = "Selecciona un cargo.") Rol role) {}

    public record UserStatusRequest(@NotNull(message = "Indica si el usuario está activo.") Boolean active) {}

    public record PasswordRequest(
            @NotBlank(message = "La contraseña es obligatoria.")
            @Size(min = 8, max = 72, message = "La contraseña debe tener entre 8 y 72 caracteres.")
            String password) {}
}
