package bo.elvalle.service;

import bo.elvalle.config.AppClock;
import bo.elvalle.domain.DetallePedido;
import bo.elvalle.domain.EstadoRevision;
import bo.elvalle.domain.Insumo;
import bo.elvalle.domain.MovimientoInventario;
import bo.elvalle.domain.Pedido;
import bo.elvalle.domain.PrecioHistorico;
import bo.elvalle.domain.Producto;
import bo.elvalle.domain.Receta;
import bo.elvalle.domain.RevisionRiesgo;
import bo.elvalle.domain.TipoMovimiento;
import bo.elvalle.dto.AnalysisDtos.EvidenceDto;
import bo.elvalle.dto.AnalysisDtos.ReviewDto;
import bo.elvalle.dto.AnalysisDtos.RiskCategory;
import bo.elvalle.dto.AnalysisDtos.RiskDto;
import bo.elvalle.dto.AnalysisDtos.RiskLevel;
import bo.elvalle.dto.AnalysisDtos.RiskReportDto;
import bo.elvalle.dto.AnalysisDtos.TargetDto;
import bo.elvalle.error.ApiException;
import bo.elvalle.repository.DetallePedidoRepository;
import bo.elvalle.repository.InsumoRepository;
import bo.elvalle.repository.MovimientoInventarioRepository;
import bo.elvalle.repository.PedidoRepository;
import bo.elvalle.repository.PrecioHistoricoRepository;
import bo.elvalle.repository.ProductoRepository;
import bo.elvalle.repository.RecetaRepository;
import bo.elvalle.repository.RevisionRiesgoRepository;
import bo.elvalle.security.AuthUser;
import bo.elvalle.util.CostCalculator;
import bo.elvalle.util.Fmt;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Indicadores de riesgo del módulo IA.
 *
 * <p>Todos se calculan con REGLAS DETERMINISTAS sobre datos registrados; no hay
 * un modelo de IA ni predicciones. Cada indicador incluye los datos usados, la
 * regla aplicada y las tablas de origen para que la recomendación sea explicable.
 * Ninguna recomendación modifica inventario, compras ni precios.
 */
@Service
public class RiskAnalysisService {
    static final int WINDOW_DAYS = 7;
    static final int PRICE_WINDOW_DAYS = 30;
    private static final BigDecimal NEAR_MIN_FACTOR = new BigDecimal("1.2");
    private static final BigDecimal TOLERANCE = new BigDecimal("0.01");

    private final InsumoRepository insumos;
    private final ProductoRepository products;
    private final RecetaRepository recipes;
    private final PedidoRepository pedidos;
    private final DetallePedidoRepository detalles;
    private final MovimientoInventarioRepository movements;
    private final PrecioHistoricoRepository priceHistory;
    private final RevisionRiesgoRepository reviews;
    private final UserNames userNames;
    private final AppClock clock;

    public RiskAnalysisService(InsumoRepository insumos, ProductoRepository products, RecetaRepository recipes,
                               PedidoRepository pedidos, DetallePedidoRepository detalles,
                               MovimientoInventarioRepository movements, PrecioHistoricoRepository priceHistory,
                               RevisionRiesgoRepository reviews, UserNames userNames, AppClock clock) {
        this.insumos = insumos;
        this.products = products;
        this.recipes = recipes;
        this.pedidos = pedidos;
        this.detalles = detalles;
        this.movements = movements;
        this.priceHistory = priceHistory;
        this.reviews = reviews;
        this.userNames = userNames;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public RiskReportDto report() {
        LocalDate today = clock.today();
        Data d = load(today);
        List<RiskDraft> drafts = new ArrayList<>();
        drafts.addAll(stockOutRisks(d));
        drafts.addAll(purchasePriceRisks(d));
        drafts.addAll(inventoryAnomalies(d));
        drafts.addAll(demandRisks(d));

        Map<String, RevisionRiesgo> reviewByKey = reviews.findByFecha(today).stream()
                .collect(Collectors.toMap(RevisionRiesgo::getClave, Function.identity()));
        Map<Integer, String> names = userNames.of(reviewByKey.values().stream().map(RevisionRiesgo::getUsuarioId).toList());

        List<RiskDto> risks = drafts.stream()
                .sorted(Comparator.comparing((RiskDraft r) -> r.level)
                        .thenComparing(r -> r.category)
                        .thenComparing(r -> r.target.name()))
                .map(r -> {
                    RevisionRiesgo rev = reviewByKey.get(r.key);
                    ReviewDto review = rev == null
                            ? new ReviewDto(EstadoRevision.PENDIENTE, null, null)
                            : new ReviewDto(rev.getEstado(), names.get(rev.getUsuarioId()), clock.offset(rev.getActualizadoEn()));
                    return new RiskDto(r.key, r.category, r.title, r.target, r.level, r.evidence, r.explanation,
                            r.recommendation, r.rule, r.sources, review);
                })
                .toList();
        return new RiskReportDto(clock.offset(clock.now()), WINDOW_DAYS, d.salesDays, risks);
    }

    /** Guarda la decisión del administrador sobre un indicador vigente (por día). */
    @Transactional
    public ReviewDto review(String key, EstadoRevision status, AuthUser actor) {
        boolean exists = report().risks().stream().anyMatch(r -> r.key().equals(key));
        if (!exists) {
            throw ApiException.notFound("El indicador ya no está vigente. Actualiza el análisis.");
        }
        LocalDate today = clock.today();
        RevisionRiesgo rev = reviews.findById(new RevisionRiesgo.Key(key, today))
                .orElseGet(() -> new RevisionRiesgo(key, today));
        rev.setEstado(status);
        rev.setUsuarioId(actor.id());
        rev.setActualizadoEn(clock.now());
        reviews.save(rev);
        return new ReviewDto(status, actor.nombre(), clock.offset(rev.getActualizadoEn()));
    }

    // ------------------------------------------------------------------ datos

    private Data load(LocalDate today) {
        Data d = new Data();
        d.insumos = insumos.findAllByOrderByIdAsc();
        d.insumoById = d.insumos.stream().collect(Collectors.toMap(Insumo::getId, Function.identity()));
        d.products = products.findAllByOrderByIdAsc();
        d.recipeByProduct = CatalogService.recipesByProduct(recipes.findAll());

        var from = today.minusDays(WINDOW_DAYS - 1L).atStartOfDay();
        var to = today.plusDays(1).atStartOfDay();
        for (MovimientoInventario m : movements.findByFechaHoraGreaterThanEqualAndFechaHoraLessThan(from, to)) {
            BigDecimal out = m.getCantidad().negate();
            switch (m.getTipo()) {
                case VENTA -> d.soldOut.merge(m.getInsumoId(), out, BigDecimal::add);
                case MERMA -> d.wasteOut.merge(m.getInsumoId(), out, BigDecimal::add);
                case AJUSTE_SALIDA -> d.adjustOut.merge(m.getInsumoId(), out, BigDecimal::add);
                case ENTRADA -> { }
            }
        }
        List<Pedido> orders = pedidos.findByFechaHoraGreaterThanEqualAndFechaHoraLessThanOrderByFechaHoraAsc(from, to);
        d.salesDays = (int) orders.stream().map(o -> o.getFechaHora().toLocalDate()).distinct().count();
        if (!orders.isEmpty()) {
            for (DetallePedido l : detalles.findByPedidoIdInOrderByIdAsc(orders.stream().map(Pedido::getId).toList())) {
                d.unitsSold.merge(l.getProductoId(), l.getCantidad(), Integer::sum);
            }
        }
        for (var t : movements.sumByInsumo()) {
            d.movementTotal.put(t.getInsumoId(), t.getTotal());
        }
        d.priceChanges = priceHistory.findDesde(today.minusDays(PRICE_WINDOW_DAYS - 1L));
        return d;
    }

    private static BigDecimal perDay(BigDecimal total, int days) {
        return days == 0 ? BigDecimal.ZERO : total.divide(BigDecimal.valueOf(days), 2, RoundingMode.HALF_UP);
    }

    // -------------------------------------------------------- A. agotamiento

    private List<RiskDraft> stockOutRisks(Data d) {
        List<RiskDraft> out = new ArrayList<>();
        for (Insumo i : d.insumos) {
            BigDecimal stock = i.getStockActual();
            BigDecimal min = i.getStockMinimo();
            BigDecimal sold = d.soldOut.getOrDefault(i.getId(), BigDecimal.ZERO);
            BigDecimal avg = perDay(sold, d.salesDays);
            BigDecimal coverage = avg.signum() > 0 ? stock.divide(avg, 1, RoundingMode.HALF_UP) : null;

            RiskLevel level;
            String title;
            if (stock.signum() <= 0) {
                level = RiskLevel.ALTO;
                title = "Insumo agotado";
            } else if (stock.compareTo(min) < 0) {
                level = coverage != null && coverage.compareTo(BigDecimal.ONE) < 0 ? RiskLevel.ALTO : RiskLevel.MEDIO;
                title = "Stock por debajo del mínimo";
            } else if (coverage != null && coverage.compareTo(BigDecimal.TWO) < 0) {
                level = RiskLevel.MEDIO;
                title = "Cobertura menor a 2 días";
            } else if (stock.compareTo(min.multiply(NEAR_MIN_FACTOR)) < 0) {
                level = RiskLevel.BAJO;
                title = "Stock cerca del mínimo";
            } else {
                continue;
            }

            BigDecimal gap = min.subtract(stock).max(BigDecimal.ZERO);
            BigDecimal suggested = gap.add(avg);
            BigDecimal estimate = CostCalculator.money(suggested.multiply(i.getCostoUnitarioActual()));
            List<EvidenceDto> ev = new ArrayList<>(List.of(
                    ev("Stock actual", Fmt.qty(stock, i.getUnidad())),
                    ev("Stock mínimo", Fmt.qty(min, i.getUnidad())),
                    ev("Consumo por ventas (7 días)", Fmt.qty(sold, i.getUnidad())),
                    ev("Consumo diario promedio", d.salesDays == 0 ? "Sin ventas registradas"
                            : Fmt.qty(avg, i.getUnidad()) + " (sobre " + d.salesDays + " día(s) con ventas)"),
                    ev("Cobertura estimada", coverage == null ? "No calculable sin ventas" : Fmt.number(coverage) + " día(s)")));

            StringBuilder why = new StringBuilder();
            if (stock.compareTo(min) < 0) {
                why.append("El stock (%s) está por debajo del mínimo definido (%s). "
                        .formatted(Fmt.qty(stock, i.getUnidad()), Fmt.qty(min, i.getUnidad())));
            } else {
                why.append("El stock (%s) está a menos del 20 %% sobre el mínimo (%s). "
                        .formatted(Fmt.qty(stock, i.getUnidad()), Fmt.qty(min, i.getUnidad())));
            }
            if (coverage != null) {
                why.append("Con el consumo promedio de %s por día alcanza para %s día(s) de operación."
                        .formatted(Fmt.qty(avg, i.getUnidad()), Fmt.number(coverage)));
            } else {
                why.append("No hay ventas recientes para estimar la cobertura.");
            }

            String recommendation;
            if (suggested.signum() > 0) {
                ev.add(ev("Cantidad sugerida", Fmt.qty(suggested, i.getUnidad()) + " (faltante al mínimo + 1 día de consumo)"));
                ev.add(ev("Costo estimado de reposición", Fmt.money(estimate) + " al precio de compra vigente"));
                recommendation = "Reponer al menos %s antes del próximo turno (costo estimado %s)."
                        .formatted(Fmt.qty(suggested, i.getUnidad()), Fmt.money(estimate));
            } else {
                recommendation = "Vigilar el consumo y planificar la compra antes de que baje del mínimo.";
            }
            out.add(new RiskDraft("AGOTAMIENTO:" + i.getId(), RiskCategory.AGOTAMIENTO, title,
                    insumo(i), level, ev, why.toString(), recommendation,
                    "ALTO si está agotado o bajo el mínimo con cobertura menor a 1 día; MEDIO si está bajo el mínimo "
                            + "o la cobertura es menor a 2 días; BAJO si está a menos del 20 % sobre el mínimo. "
                            + "Cobertura = stock ÷ consumo diario promedio por ventas.",
                    List.of("insumo (stock_actual, stock_minimo, costo_unitario_actual)",
                            "movimientos_inventario (tipo VENTA, últimos 7 días)", "pedidos (días con ventas)")));
        }
        return out;
    }

    // ---------------------------------------------------- B. precios de compra

    private List<RiskDraft> purchasePriceRisks(Data d) {
        List<RiskDraft> out = new ArrayList<>();
        Map<String, PrecioHistorico> latest = new LinkedHashMap<>();
        for (PrecioHistorico p : d.priceChanges) {
            latest.putIfAbsent(p.getInsumoId(), p);
        }
        for (PrecioHistorico p : latest.values()) {
            Insumo i = d.insumoById.get(p.getInsumoId());
            if (i == null || p.getPrecioAnterior() == null) {
                continue;
            }
            BigDecimal change = CostCalculator.percentChange(p.getPrecioAnterior(), p.getPrecioUnitario());
            if (change == null || change.abs().compareTo(BigDecimal.valueOf(5)) < 0) {
                continue;
            }
            boolean increase = change.signum() > 0;
            RiskLevel level = !increase ? RiskLevel.BAJO
                    : change.compareTo(BigDecimal.valueOf(20)) >= 0 ? RiskLevel.ALTO
                    : change.compareTo(BigDecimal.TEN) >= 0 ? RiskLevel.MEDIO : RiskLevel.BAJO;

            List<EvidenceDto> ev = new ArrayList<>(List.of(
                    ev("Precio anterior", Fmt.purchasePrice(p.getPrecioAnterior(), i.getUnidad())),
                    ev("Precio nuevo", Fmt.purchasePrice(p.getPrecioUnitario(), i.getUnidad())),
                    ev("Variación", (increase ? "+" : "") + Fmt.pct(change)),
                    ev("Fecha del cambio", p.getFecha().toString())));
            int affected = 0;
            String lowestName = null;
            BigDecimal lowestMargin = null;
            for (Producto prod : d.products) {
                List<Receta> recipe = d.recipeByProduct.getOrDefault(prod.getId(), List.of());
                if (recipe.stream().noneMatch(r -> r.getInsumoId().equals(i.getId()))) {
                    continue;
                }
                affected++;
                BigDecimal now = CostCalculator.recipeCost(recipe, id -> CatalogService.currentCost(d.insumoById, id));
                BigDecimal before = CostCalculator.recipeCost(recipe, id -> id.equals(i.getId())
                        ? p.getPrecioAnterior() : CatalogService.currentCost(d.insumoById, id));
                BigDecimal marginNow = CostCalculator.margin(prod.getPrecioVenta(), now);
                BigDecimal marginBefore = CostCalculator.margin(prod.getPrecioVenta(), before);
                ev.add(ev(prod.getNombre(), "Costo %s → %s · margen %s → %s".formatted(
                        Fmt.money(before), Fmt.money(now), Fmt.pct(marginBefore), Fmt.pct(marginNow))));
                if (lowestMargin == null || marginNow.compareTo(lowestMargin) < 0) {
                    lowestMargin = marginNow;
                    lowestName = prod.getNombre();
                }
            }
            String explanation = "El precio de compra de %s %s %s (%s → %s). Afecta el costo de %d receta(s); "
                    .formatted(i.getNombre(), increase ? "subió" : "bajó", Fmt.pct(change.abs()),
                            Fmt.purchasePrice(p.getPrecioAnterior(), i.getUnidad()),
                            Fmt.purchasePrice(p.getPrecioUnitario(), i.getUnidad()), affected)
                    + (increase ? "como los precios de venta no cambian, el margen bruto disminuye."
                    : "el margen bruto mejora sin cambiar precios de venta.");
            String recommendation = increase
                    ? "Confirmar el precio con el proveedor o cotizar alternativas."
                    + (lowestName == null ? "" : " Evaluar si el margen de %s (%s) sigue siendo aceptable."
                    .formatted(lowestName, Fmt.pct(lowestMargin)))
                    + " Cualquier cambio de precio de venta lo decide el administrador."
                    : "Verificar que el nuevo precio se mantenga en las próximas compras.";
            out.add(new RiskDraft("PRECIO_COMPRA:" + i.getId() + ":" + p.getId(), RiskCategory.PRECIO_COMPRA,
                    increase ? "Aumento del precio de compra" : "Baja del precio de compra", insumo(i), level, ev,
                    explanation, recommendation,
                    "Último cambio de cada insumo en 30 días con variación de al menos 5 %. ALTO si sube 20 % o más; "
                            + "MEDIO si sube entre 10 % y 20 %; BAJO para subidas menores o bajas de precio.",
                    List.of("precios_historicos (precio_anterior, precio_unitario, fecha)", "recetas",
                            "productos (precio_venta)")));
        }
        return out;
    }

    // ------------------------------------------------ C. anomalías de inventario

    private List<RiskDraft> inventoryAnomalies(Data d) {
        List<RiskDraft> out = new ArrayList<>();
        for (Insumo i : d.insumos) {
            // C1. Conciliación: stock inicial + movimientos debe igualar el stock registrado.
            BigDecimal moves = d.movementTotal.getOrDefault(i.getId(), BigDecimal.ZERO);
            BigDecimal expected = i.getStockInicial().add(moves);
            BigDecimal diff = i.getStockActual().subtract(expected);
            if (diff.abs().compareTo(TOLERANCE) > 0) {
                out.add(new RiskDraft("ANOMALIA_STOCK:" + i.getId(), RiskCategory.ANOMALIA_INVENTARIO,
                        "Stock no coincide con los movimientos", insumo(i), RiskLevel.ALTO,
                        List.of(ev("Stock inicial", Fmt.qty(i.getStockInicial(), i.getUnidad())),
                                ev("Suma de movimientos registrados", Fmt.qty(moves, i.getUnidad())),
                                ev("Stock esperado", Fmt.qty(expected, i.getUnidad())),
                                ev("Stock registrado", Fmt.qty(i.getStockActual(), i.getUnidad())),
                                ev("Diferencia", Fmt.qty(diff, i.getUnidad()))),
                        "El stock registrado difiere en %s del que resulta de sumar los movimientos. Indica un cambio "
                                .formatted(Fmt.qty(diff.abs(), i.getUnidad()))
                                + "hecho fuera del flujo del sistema (por ejemplo, una edición directa en la base) "
                                + "o un movimiento sin registrar.",
                        "Realizar un conteo físico y registrar un ajuste con su motivo para recuperar la trazabilidad.",
                        "Stock esperado = stock_inicial + suma de movimientos. Cualquier diferencia mayor a 0,01 es ALTO.",
                        List.of("insumo (stock_inicial, stock_actual)", "movimientos_inventario (todos los tipos)")));
            }

            // C2. Salidas que no corresponden a ventas (mermas y ajustes).
            BigDecimal waste = d.wasteOut.getOrDefault(i.getId(), BigDecimal.ZERO);
            BigDecimal adjust = d.adjustOut.getOrDefault(i.getId(), BigDecimal.ZERO);
            BigDecimal nonSale = waste.add(adjust);
            BigDecimal sold = d.soldOut.getOrDefault(i.getId(), BigDecimal.ZERO);
            BigDecimal totalOut = nonSale.add(sold);
            if (nonSale.signum() <= 0 || totalOut.signum() <= 0) {
                continue;
            }
            BigDecimal ratio = nonSale.multiply(BigDecimal.valueOf(100)).divide(totalOut, 1, RoundingMode.HALF_UP);
            if (ratio.compareTo(BigDecimal.TEN) < 0) {
                continue;
            }
            RiskLevel level = ratio.compareTo(BigDecimal.valueOf(25)) >= 0 ? RiskLevel.ALTO : RiskLevel.MEDIO;
            out.add(new RiskDraft("SALIDAS_SIN_VENTA:" + i.getId(), RiskCategory.ANOMALIA_INVENTARIO,
                    "Salidas altas que no son ventas", insumo(i), level,
                    List.of(ev("Mermas (7 días)", Fmt.qty(waste, i.getUnidad())),
                            ev("Ajustes de salida (7 días)", Fmt.qty(adjust, i.getUnidad())),
                            ev("Consumo por ventas (7 días)", Fmt.qty(sold, i.getUnidad())),
                            ev("Proporción sin venta", Fmt.pct(ratio))),
                    "El %s de las salidas de %s en los últimos 7 días no corresponde a ventas."
                            .formatted(Fmt.pct(ratio), i.getNombre()),
                    "Revisar los motivos de merma, el almacenamiento y el porcionado; confirmar que cada ajuste esté justificado.",
                    "Proporción = (mermas + ajustes de salida) ÷ salidas totales en 7 días. MEDIO desde 10 %; ALTO desde 25 %.",
                    List.of("movimientos_inventario (MERMA, AJUSTE_SALIDA, VENTA)", "mermas")));
        }
        return out;
    }

    // --------------------------------------------------------------- D. demanda

    private List<RiskDraft> demandRisks(Data d) {
        List<RiskDraft> out = new ArrayList<>();
        for (Producto p : d.products) {
            List<Receta> recipe = d.recipeByProduct.getOrDefault(p.getId(), List.of());
            if (recipe.isEmpty()) {
                continue;
            }
            Integer preparable = null;
            Receta limiting = null;
            for (Receta r : recipe) {
                Insumo i = d.insumoById.get(r.getInsumoId());
                if (i == null || r.getCantidad().signum() <= 0) {
                    continue;
                }
                int possible = i.getStockActual().max(BigDecimal.ZERO)
                        .divide(r.getCantidad(), 0, RoundingMode.FLOOR).intValue();
                if (preparable == null || possible < preparable) {
                    preparable = possible;
                    limiting = r;
                }
            }
            if (preparable == null) {
                continue;
            }
            int sold = d.unitsSold.getOrDefault(p.getId(), 0);
            BigDecimal avg = perDay(BigDecimal.valueOf(sold), d.salesDays);
            BigDecimal prep = BigDecimal.valueOf(preparable);

            RiskLevel level;
            String title;
            if (preparable == 0) {
                level = RiskLevel.ALTO;
                title = "Sin insumos para preparar";
            } else if (avg.signum() > 0 && prep.compareTo(avg) < 0) {
                level = RiskLevel.ALTO;
                title = "La demanda habitual supera lo que se puede preparar";
            } else if (avg.signum() > 0 && prep.compareTo(avg.multiply(new BigDecimal("1.5"))) < 0) {
                level = RiskLevel.MEDIO;
                title = "Producción ajustada frente a la demanda";
            } else {
                continue;
            }
            Insumo lim = d.insumoById.get(limiting.getInsumoId());
            BigDecimal neededForDay = avg.multiply(limiting.getCantidad()).subtract(lim.getStockActual()).max(BigDecimal.ZERO);
            List<EvidenceDto> ev = List.of(
                    ev("Unidades vendidas (7 días)", String.valueOf(sold)),
                    ev("Promedio diario", d.salesDays == 0 ? "Sin ventas registradas"
                            : Fmt.number(avg) + " unid (sobre " + d.salesDays + " día(s) con ventas)"),
                    ev("Unidades preparables con el stock actual", String.valueOf(preparable)),
                    ev("Insumo limitante", "%s: %s disponibles, %s por unidad".formatted(lim.getNombre(),
                            Fmt.qty(lim.getStockActual(), lim.getUnidad()), Fmt.qty(limiting.getCantidad(), lim.getUnidad()))));
            String explanation = avg.signum() > 0
                    ? "Con el stock actual se pueden preparar %d unidad(es) de %s, frente a un promedio de %s vendidas por día. El insumo limitante es %s."
                    .formatted(preparable, p.getNombre(), Fmt.number(avg), lim.getNombre())
                    : "Con el stock actual no se puede preparar ninguna unidad de %s. El insumo limitante es %s."
                    .formatted(p.getNombre(), lim.getNombre());
            String recommendation = neededForDay.signum() > 0
                    ? "Reponer %s antes del próximo turno: para cubrir un día promedio faltan %s."
                    .formatted(lim.getNombre(), Fmt.qty(neededForDay, lim.getUnidad()))
                    : "Reponer %s antes de volver a ofrecer el producto.".formatted(lim.getNombre());
            out.add(new RiskDraft("DEMANDA:" + p.getId(), RiskCategory.DEMANDA, title,
                    new TargetDto("producto", p.getId(), p.getNombre()), level, ev, explanation, recommendation,
                    "Unidades preparables = mínimo, entre los insumos de la receta, de stock ÷ cantidad por unidad. "
                            + "ALTO si es 0 o menor al promedio diario vendido; MEDIO si es menor a 1,5 veces ese promedio.",
                    List.of("recetas", "insumo (stock_actual)", "detalle_pedido y pedidos (últimos 7 días)")));
        }
        return out;
    }

    // ------------------------------------------------------------- utilidades

    private static EvidenceDto ev(String label, String value) {
        return new EvidenceDto(label, value);
    }

    private static TargetDto insumo(Insumo i) {
        return new TargetDto("insumo", i.getId(), i.getNombre());
    }

    private static final class Data {
        List<Insumo> insumos;
        Map<String, Insumo> insumoById;
        List<Producto> products;
        Map<String, List<Receta>> recipeByProduct;
        final Map<String, BigDecimal> soldOut = new HashMap<>();
        final Map<String, BigDecimal> wasteOut = new HashMap<>();
        final Map<String, BigDecimal> adjustOut = new HashMap<>();
        final Map<String, Integer> unitsSold = new HashMap<>();
        final Map<String, BigDecimal> movementTotal = new HashMap<>();
        List<PrecioHistorico> priceChanges;
        int salesDays;
    }

    private record RiskDraft(String key, RiskCategory category, String title, TargetDto target, RiskLevel level,
                             List<EvidenceDto> evidence, String explanation, String recommendation, String rule,
                             List<String> sources) {}
}
