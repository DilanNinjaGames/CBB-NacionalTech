package bo.elvalle.dto;

import bo.elvalle.domain.UnidadMedicion;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public final class ReportDtos {
    private ReportDtos() {}

    /** Resumen de una jornada con importes congelados al registrar cada pedido. */
    public record ReportSummaryDto(LocalDate date, int orders, int units, BigDecimal sales, BigDecimal costs,
                                   BigDecimal profit, BigDecimal marginPct, int packagingUnits,
                                   List<ProductSalesDto> products, List<ConsumptionDto> consumption) {}

    public record ProductSalesDto(String productId, String name, int units, BigDecimal revenue,
                                  BigDecimal cost, BigDecimal profit) {}

    /** Consumo por ventas (movimientos VENTA) del día y existencia vigente. */
    public record ConsumptionDto(String ingredientId, String name, UnidadMedicion unit, BigDecimal consumed,
                                 BigDecimal stock) {}
}
