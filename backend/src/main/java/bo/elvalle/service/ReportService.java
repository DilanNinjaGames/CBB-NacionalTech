package bo.elvalle.service;

import bo.elvalle.domain.DetallePedido;
import bo.elvalle.domain.Insumo;
import bo.elvalle.domain.MovimientoInventario;
import bo.elvalle.domain.Pedido;
import bo.elvalle.domain.Producto;
import bo.elvalle.domain.TipoMovimiento;
import bo.elvalle.dto.ReportDtos.ConsumptionDto;
import bo.elvalle.dto.ReportDtos.ProductSalesDto;
import bo.elvalle.dto.ReportDtos.ReportSummaryDto;
import bo.elvalle.repository.DetallePedidoRepository;
import bo.elvalle.repository.InsumoRepository;
import bo.elvalle.repository.MovimientoInventarioRepository;
import bo.elvalle.repository.PedidoRepository;
import bo.elvalle.repository.ProductoRepository;
import bo.elvalle.util.CostCalculator;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Indicadores de una jornada. Usa los importes congelados en cada pedido, por
 * lo que cambios posteriores de precios o costos no alteran el reporte.
 */
@Service
public class ReportService {
    private final PedidoRepository pedidos;
    private final DetallePedidoRepository detalles;
    private final ProductoRepository products;
    private final InsumoRepository insumos;
    private final MovimientoInventarioRepository movements;

    public ReportService(PedidoRepository pedidos, DetallePedidoRepository detalles, ProductoRepository products,
                         InsumoRepository insumos, MovimientoInventarioRepository movements) {
        this.pedidos = pedidos;
        this.detalles = detalles;
        this.products = products;
        this.insumos = insumos;
        this.movements = movements;
    }

    @Transactional(readOnly = true)
    public ReportSummaryDto summary(LocalDate date) {
        var from = date.atStartOfDay();
        var to = date.plusDays(1).atStartOfDay();
        List<Pedido> orders = pedidos.findByFechaHoraGreaterThanEqualAndFechaHoraLessThanOrderByFechaHoraAsc(from, to);
        List<DetallePedido> lines = orders.isEmpty() ? List.of()
                : detalles.findByPedidoIdInOrderByIdAsc(orders.stream().map(Pedido::getId).toList());
        Map<String, Producto> productById = products.findAll().stream()
                .collect(Collectors.toMap(Producto::getId, Function.identity()));

        BigDecimal sales = sum(orders.stream().map(Pedido::getTotal).toList());
        BigDecimal costs = sum(orders.stream().map(Pedido::getCostoTotal).toList());
        BigDecimal profit = sales.subtract(costs);
        BigDecimal margin = sales.signum() == 0 ? BigDecimal.ZERO.setScale(2)
                : profit.multiply(BigDecimal.valueOf(100)).divide(sales, 2, RoundingMode.HALF_UP);
        int units = lines.stream().mapToInt(DetallePedido::getCantidad).sum();
        Map<String, List<DetallePedido>> linesByOrder =
                lines.stream().collect(Collectors.groupingBy(DetallePedido::getPedidoId));
        int packaging = orders.stream()
                .mapToInt(o -> OrderService.packagingUnits(o, linesByOrder.getOrDefault(o.getId(), List.of()), productById))
                .sum();

        Map<String, List<DetallePedido>> linesByProduct =
                lines.stream().collect(Collectors.groupingBy(DetallePedido::getProductoId));
        List<ProductSalesDto> byProduct = productById.values().stream()
                .sorted(Comparator.comparing(Producto::getId))
                .map(p -> {
                    List<DetallePedido> ls = linesByProduct.getOrDefault(p.getId(), List.of());
                    BigDecimal revenue = sum(ls.stream().map(DetallePedido::getSubtotal).toList());
                    BigDecimal cost = CostCalculator.money(ls.stream()
                            .map(l -> l.getCostoUnitario().multiply(BigDecimal.valueOf(l.getCantidad())))
                            .reduce(BigDecimal.ZERO, BigDecimal::add));
                    return new ProductSalesDto(p.getId(), p.getNombre(),
                            ls.stream().mapToInt(DetallePedido::getCantidad).sum(), revenue, cost,
                            revenue.subtract(cost));
                })
                .sorted(Comparator.comparingInt(ProductSalesDto::units).reversed())
                .toList();

        Map<String, BigDecimal> consumed = new HashMap<>();
        for (MovimientoInventario m : movements.findByFechaHoraGreaterThanEqualAndFechaHoraLessThan(from, to)) {
            if (m.getTipo() == TipoMovimiento.VENTA) {
                consumed.merge(m.getInsumoId(), m.getCantidad().negate(), BigDecimal::add);
            }
        }
        List<ConsumptionDto> consumption = insumos.findAllByOrderByIdAsc().stream()
                .map((Insumo i) -> new ConsumptionDto(i.getId(), i.getNombre(), i.getUnidad(),
                        consumed.getOrDefault(i.getId(), BigDecimal.ZERO), i.getStockActual()))
                .toList();

        return new ReportSummaryDto(date, orders.size(), units, sales, costs, profit, margin, packaging,
                byProduct, consumption);
    }

    private static BigDecimal sum(List<BigDecimal> values) {
        return CostCalculator.money(values.stream().reduce(BigDecimal.ZERO, BigDecimal::add));
    }
}
