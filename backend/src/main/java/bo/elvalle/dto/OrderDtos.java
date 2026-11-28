package bo.elvalle.dto;

import bo.elvalle.domain.Area;
import bo.elvalle.domain.EstadoComanda;
import bo.elvalle.domain.EstadoPedido;
import bo.elvalle.domain.Modalidad;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;

public final class OrderDtos {
    private OrderDtos() {}

    /**
     * @param items        { productoId: cantidad }
     * @param customerName opcional; si se omite se registra «S/N» (sin nombre)
     * @param customerNit  opcional; si se omite se registra 0 (consumidor final)
     */
    public record OrderRequest(
            @NotNull(message = "Selecciona la modalidad.") Modalidad mode,
            @Size(max = 20, message = "Nombre de mesa demasiado largo.") String table,
            @Size(max = 20, message = "El nombre del cliente admite hasta 20 caracteres.") String customerName,
            @PositiveOrZero(message = "El NIT/CI no puede ser negativo.")
            @Max(value = 9_999_999_999_999L, message = "NIT/CI demasiado largo.") Long customerNit,
            @NotEmpty(message = "Agrega al menos un producto.")
            Map<String, @NotNull @Min(value = 1, message = "Cantidad inválida.")
                    @Max(value = 99, message = "Máximo 99 unidades por producto.") Integer> items) {}

    public record OrderLineDto(String productId, String productName, int quantity, BigDecimal unitPrice,
                               BigDecimal unitCost, BigDecimal subtotal) {}

    public record TicketStateDto(EstadoComanda status, OffsetDateTime updatedAt) {}

    /**
     * Pedido completo (solo ADMIN): incluye costos congelados al registrar.
     *
     * @param tickets estado por área, con claves "cocina" y/o "barra"
     */
    public record OrderDto(String id, Modalidad mode, String table, String customerName, Long customerNit,
                           List<OrderLineDto> lines, OffsetDateTime createdAt, BigDecimal total, BigDecimal cost,
                           int packagingUnits, EstadoPedido status, Map<String, TicketStateDto> tickets,
                           String registeredBy) {}

    /** Comprobante para el punto de venta (sin costos). */
    public record OrderReceiptDto(String id, Modalidad mode, String table, String customerName,
                                  BigDecimal total, List<Area> areas, OffsetDateTime createdAt) {}

    public record TicketLineDto(String productId, String productName, int quantity) {}

    /** Comanda de un área: solo los productos que prepara esa área, sin importes. */
    public record TicketDto(String orderId, Area area, EstadoComanda status, OffsetDateTime updatedAt,
                            OffsetDateTime createdAt, Modalidad mode, String table, String customerName,
                            List<TicketLineDto> lines, int packagingUnits) {}
}
