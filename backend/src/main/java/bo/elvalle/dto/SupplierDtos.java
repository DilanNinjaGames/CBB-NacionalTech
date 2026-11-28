package bo.elvalle.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public final class SupplierDtos {
    private SupplierDtos() {}

    public record SupplierDto(String id, String name, String phone, boolean active) {}

    public record SupplierRequest(
            @NotBlank(message = "El nombre es obligatorio.") @Size(max = 120, message = "Nombre demasiado largo.")
            String name,
            @Size(max = 30, message = "Teléfono demasiado largo.")
            @Pattern(regexp = "^[0-9+()\\-\\s]*$", message = "El teléfono solo admite números, espacios, +, - y paréntesis.")
            String phone,
            Boolean active) {}
}
