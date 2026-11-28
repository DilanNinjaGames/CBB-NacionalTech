package bo.elvalle.dto;

import bo.elvalle.domain.Area;
import bo.elvalle.domain.Categoria;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.Map;

public final class CatalogDtos {
    private CatalogDtos() {}

    /**
     * Producto con su receta.
     *
     * @param baseCost    costo de receta con los precios de compra iniciales (referencia)
     * @param currentCost costo de receta con los precios de compra vigentes (productos.costo_base)
     * @param margin      margen bruto vigente en % (productos.margen_bruto)
     * @param recipe      cantidad de cada insumo por unidad: { insumoId: cantidad }
     */
    public record ProductDto(String id, String name, Categoria category, Area area, BigDecimal price,
                             BigDecimal baseCost, BigDecimal currentCost, BigDecimal margin,
                             Map<String, BigDecimal> recipe) {}

    public record SalePriceRequest(
            @NotNull(message = "Indica el precio.")
            @DecimalMin(value = "0.01", message = "El precio debe ser mayor a cero.")
            @DecimalMax(value = "99999.99", message = "Precio demasiado alto.")
            BigDecimal price) {}

    public record SalePriceChangeDto(String productId, BigDecimal before, BigDecimal after,
                                     OffsetDateTime createdAt, String user) {}

    public record SalePriceResult(ProductDto product, SalePriceChangeDto change) {}
}
