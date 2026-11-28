package bo.elvalle.dto;

import bo.elvalle.domain.EstadoAlerta;
import bo.elvalle.domain.TipoMovimiento;
import bo.elvalle.domain.UnidadMedicion;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;

public final class InventoryDtos {
    private InventoryDtos() {}

    /**
     * Insumo completo (solo ADMIN).
     *
     * @param cost        costo de COMPRA vigente por unidad base (Bs/g, Bs/ml o Bs/unid)
     * @param packaging   true para el insumo que se descuenta por cada plato para llevar
     */
    public record IngredientDto(String id, String name, UnidadMedicion unit, BigDecimal stock, BigDecimal min,
                                BigDecimal cost, BigDecimal initialCost, BigDecimal initialStock,
                                String supplierId, boolean packaging) {}

    /** Existencias sin costos, para validar disponibilidad en el punto de venta. */
    public record StockLevelDto(String id, String name, UnidadMedicion unit, BigDecimal stock, BigDecimal min,
                                boolean packaging) {}

    public record PurchaseCostRequest(
            @NotNull(message = "Indica el costo de compra.")
            @DecimalMin(value = "0.0001", message = "El costo debe ser mayor a cero.")
            @DecimalMax(value = "99999", message = "Costo demasiado alto.")
            BigDecimal cost,
            @Size(max = 255, message = "Observación demasiado larga.") String note) {}

    /** Registro de precios_historicos. before puede ser null en registros cargados fuera del sistema. */
    public record PurchaseCostChangeDto(String id, String ingredientId, BigDecimal before, BigDecimal after,
                                        LocalDate date, OffsetDateTime createdAt, String note) {}

    public record PurchaseCostResult(IngredientDto ingredient, PurchaseCostChangeDto change) {}

    public record MovementRequest(
            @NotBlank(message = "Selecciona un insumo.") String ingredientId,
            @NotNull(message = "Selecciona el tipo de movimiento.") TipoMovimiento type,
            @NotNull(message = "Indica la cantidad.")
            @DecimalMin(value = "0.01", message = "La cantidad debe ser mayor a cero.")
            @Digits(integer = 8, fraction = 2, message = "Usa como máximo 2 decimales.")
            BigDecimal quantity,
            @NotBlank(message = "Indica el motivo del movimiento.")
            @Size(max = 255, message = "Motivo demasiado largo.") String reason) {}

    /** quantity lleva signo: positivo para entradas, negativo para salidas. */
    public record MovementDto(Long id, String ingredientId, TipoMovimiento type, BigDecimal quantity,
                              BigDecimal stockAfter, String reason, String user, String orderId,
                              OffsetDateTime createdAt) {}

    public record MovementResult(IngredientDto ingredient, MovementDto movement) {}

    public record WasteDto(String id, String ingredientId, LocalDate date, BigDecimal quantity, String reason) {}

    public record StockAlertDto(Integer id, String ingredientId, String ingredientName, UnidadMedicion unit,
                                BigDecimal stockAtAlert, BigDecimal currentStock, BigDecimal min,
                                EstadoAlerta status, OffsetDateTime createdAt) {}
}
