package bo.elvalle.service;

import bo.elvalle.config.AppClock;
import bo.elvalle.config.IdGenerator;
import bo.elvalle.domain.Area;
import bo.elvalle.domain.Categoria;
import bo.elvalle.domain.Comanda;
import bo.elvalle.domain.DetallePedido;
import bo.elvalle.domain.Enums;
import bo.elvalle.domain.Insumo;
import bo.elvalle.domain.Modalidad;
import bo.elvalle.domain.MovimientoInventario;
import bo.elvalle.domain.Pedido;
import bo.elvalle.domain.Producto;
import bo.elvalle.domain.Receta;
import bo.elvalle.domain.TipoMovimiento;
import bo.elvalle.dto.OrderDtos.OrderDto;
import bo.elvalle.dto.OrderDtos.OrderLineDto;
import bo.elvalle.dto.OrderDtos.OrderReceiptDto;
import bo.elvalle.dto.OrderDtos.OrderRequest;
import bo.elvalle.dto.OrderDtos.TicketStateDto;
import bo.elvalle.error.ApiException;
import bo.elvalle.repository.ComandaRepository;
import bo.elvalle.repository.DetallePedidoRepository;
import bo.elvalle.repository.InsumoRepository;
import bo.elvalle.repository.MovimientoInventarioRepository;
import bo.elvalle.repository.PedidoRepository;
import bo.elvalle.repository.ProductoRepository;
import bo.elvalle.repository.RecetaRepository;
import bo.elvalle.security.AuthUser;
import bo.elvalle.util.CostCalculator;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class OrderService {
    static final String DEFAULT_CUSTOMER = "S/N";

    private final PedidoRepository pedidos;
    private final DetallePedidoRepository detalles;
    private final ComandaRepository comandas;
    private final ProductoRepository products;
    private final RecetaRepository recipes;
    private final InsumoRepository insumos;
    private final MovimientoInventarioRepository movements;
    private final StockAlertService alertService;
    private final InventoryService inventory;
    private final IdGenerator ids;
    private final UserNames userNames;
    private final AppClock clock;

    public OrderService(PedidoRepository pedidos, DetallePedidoRepository detalles, ComandaRepository comandas,
                        ProductoRepository products, RecetaRepository recipes, InsumoRepository insumos,
                        MovimientoInventarioRepository movements, StockAlertService alertService,
                        InventoryService inventory, IdGenerator ids, UserNames userNames, AppClock clock) {
        this.pedidos = pedidos;
        this.detalles = detalles;
        this.comandas = comandas;
        this.products = products;
        this.recipes = recipes;
        this.insumos = insumos;
        this.movements = movements;
        this.alertService = alertService;
        this.inventory = inventory;
        this.ids = ids;
        this.userNames = userNames;
        this.clock = clock;
    }

    /**
     * Registra un pedido de forma atómica: pedido, detalle, comandas, descuento de
     * inventario por receta (más un envase por plato para llevar), movimientos y
     * alertas. Si algo falla, no se guarda nada.
     */
    @Transactional
    public OrderReceiptDto create(OrderRequest req, AuthUser actor) {
        Map<String, Integer> items = new TreeMap<>(req.items());
        String table = req.table() == null ? null : req.table().trim();
        if (req.mode() == Modalidad.MESA && (table == null || table.isEmpty())) {
            throw ApiException.badRequest("TABLE_REQUIRED", "Selecciona una mesa.");
        }
        Map<String, Producto> productById = products.findAllById(items.keySet()).stream()
                .collect(Collectors.toMap(Producto::getId, Function.identity()));
        for (String id : items.keySet()) {
            if (!productById.containsKey(id)) {
                throw ApiException.badRequest("UNKNOWN_PRODUCT", "Producto inexistente: " + id);
            }
        }
        Map<String, List<Receta>> recipeByProduct =
                CatalogService.recipesByProduct(recipes.findByProductoIdIn(items.keySet()));

        // 1. Consumo total por insumo (cantidad de receta × unidades vendidas).
        Map<String, BigDecimal> needed = new TreeMap<>();
        int packagingUnits = 0;
        for (var e : items.entrySet()) {
            BigDecimal qty = BigDecimal.valueOf(e.getValue());
            for (Receta r : recipeByProduct.getOrDefault(e.getKey(), List.of())) {
                needed.merge(r.getInsumoId(), r.getCantidad().multiply(qty), BigDecimal::add);
            }
            if (req.mode() == Modalidad.PARA_LLEVAR && productById.get(e.getKey()).getCategoria() == Categoria.PLATOS) {
                packagingUnits += e.getValue();
            }
        }
        String packagingId = inventory.packagingId();
        if (packagingUnits > 0) {
            needed.merge(packagingId, BigDecimal.valueOf(packagingUnits), BigDecimal::add);
        }

        // 2. Bloqueo de filas y validación de stock antes de escribir nada.
        Map<String, Insumo> locked = insumos.findAllForUpdate(needed.keySet()).stream()
                .collect(Collectors.toMap(Insumo::getId, Function.identity()));
        for (var e : needed.entrySet()) {
            Insumo i = locked.get(e.getKey());
            if (i == null) {
                throw ApiException.conflict("MISSING_INGREDIENT", "Falta configurar el insumo " + e.getKey() + ".");
            }
            if (i.getStockActual().compareTo(e.getValue()) < 0) {
                throw ApiException.conflict("INSUFFICIENT_STOCK", "Stock insuficiente: %s (se necesitan %s %s, hay %s)."
                        .formatted(i.getNombre(), plain(e.getValue()), i.getUnidad().json(), plain(i.getStockActual())));
            }
        }

        // 3. Importes con precios y costos vigentes (quedan congelados en el pedido).
        String pedidoId = ids.nextPedidoId();
        var now = clock.now();
        BigDecimal total = BigDecimal.ZERO;
        BigDecimal cost = BigDecimal.ZERO;
        List<DetallePedido> lines = new ArrayList<>();
        Set<Area> areas = EnumSet.noneOf(Area.class);
        for (var e : items.entrySet()) {
            Producto p = productById.get(e.getKey());
            int qty = e.getValue();
            BigDecimal unitCost = CostCalculator.recipeCost(recipeByProduct.getOrDefault(p.getId(), List.of()),
                    id -> CatalogService.currentCost(locked, id));
            BigDecimal subtotal = CostCalculator.money(p.getPrecioVenta().multiply(BigDecimal.valueOf(qty)));
            total = total.add(subtotal);
            cost = cost.add(unitCost.multiply(BigDecimal.valueOf(qty)));
            lines.add(new DetallePedido(pedidoId, p.getId(), qty, p.getPrecioVenta(), subtotal, unitCost));
            areas.add(p.getArea());
        }
        if (packagingUnits > 0) {
            cost = cost.add(locked.get(packagingId).getCostoUnitarioActual().multiply(BigDecimal.valueOf(packagingUnits)));
        }

        Pedido pedido = new Pedido();
        pedido.setId(pedidoId);
        pedido.setFechaHora(now);
        pedido.setModalidad(req.mode());
        pedido.setMesa(req.mode() == Modalidad.MESA ? table : null);
        pedido.setNombreCliente(req.customerName() == null || req.customerName().isBlank()
                ? DEFAULT_CUSTOMER : req.customerName().trim());
        pedido.setNitCliente(req.customerNit() == null ? 0L : req.customerNit());
        pedido.setTotal(CostCalculator.money(total));
        pedido.setCostoTotal(CostCalculator.money(cost));
        pedido.setUsuarioId(actor.id());
        pedidos.saveAndFlush(pedido);
        detalles.saveAll(lines);
        for (Area area : areas) {
            comandas.save(new Comanda(pedidoId, area, now));
        }

        // 4. Descuento de inventario y movimientos VENTA.
        for (var e : needed.entrySet()) {
            Insumo i = locked.get(e.getKey());
            BigDecimal after = i.getStockActual().subtract(e.getValue());
            i.setStockActual(after);
            movements.save(new MovimientoInventario(now, TipoMovimiento.VENTA, e.getValue().negate(), after,
                    "Pedido #" + pedidoId, i.getId(), pedidoId, null, actor.id()));
            alertService.evaluate(i);
        }

        return new OrderReceiptDto(pedidoId, pedido.getModalidad(), pedido.getMesa(), pedido.getNombreCliente(),
                pedido.getTotal(), List.copyOf(areas), clock.offset(now));
    }

    @Transactional(readOnly = true)
    public List<OrderDto> listByDate(LocalDate date) {
        List<Pedido> rows = pedidos.findByFechaHoraGreaterThanEqualAndFechaHoraLessThanOrderByFechaHoraAsc(
                date.atStartOfDay(), date.plusDays(1).atStartOfDay());
        return toDtos(rows);
    }

    @Transactional(readOnly = true)
    public OrderDto get(String id) {
        Pedido p = pedidos.findById(id).orElseThrow(() -> ApiException.notFound("Pedido no encontrado."));
        return toDtos(List.of(p)).getFirst();
    }

    private List<OrderDto> toDtos(List<Pedido> rows) {
        if (rows.isEmpty()) {
            return List.of();
        }
        List<String> pedidoIds = rows.stream().map(Pedido::getId).toList();
        Map<String, List<DetallePedido>> linesBy = detalles.findByPedidoIdInOrderByIdAsc(pedidoIds).stream()
                .collect(Collectors.groupingBy(DetallePedido::getPedidoId));
        Map<String, List<Comanda>> ticketsBy = comandas.findByPedidoIdIn(pedidoIds).stream()
                .collect(Collectors.groupingBy(Comanda::getPedidoId));
        Map<String, Producto> productById = products.findAll().stream()
                .collect(Collectors.toMap(Producto::getId, Function.identity()));
        Map<Integer, String> names = userNames.of(rows.stream().map(Pedido::getUsuarioId).toList());

        return rows.stream().map(p -> {
            List<DetallePedido> lines = linesBy.getOrDefault(p.getId(), List.of());
            Map<String, TicketStateDto> tickets = new LinkedHashMap<>();
            ticketsBy.getOrDefault(p.getId(), List.of()).stream()
                    .sorted(Comparator.comparing(Comanda::getArea))
                    .forEach(c -> tickets.put(Enums.json(c.getArea()),
                            new TicketStateDto(c.getEstado(), clock.offset(c.getActualizadoEn()))));
            return new OrderDto(p.getId(), p.getModalidad(), p.getMesa(), p.getNombreCliente(), p.getNitCliente(),
                    lines.stream().map(l -> new OrderLineDto(l.getProductoId(), nameOf(productById, l.getProductoId()),
                            l.getCantidad(), l.getPrecioUnitario(), l.getCostoUnitario(), l.getSubtotal())).toList(),
                    clock.offset(p.getFechaHora()), p.getTotal(), p.getCostoTotal(),
                    packagingUnits(p, lines, productById), p.getEstado(), tickets, names.get(p.getUsuarioId()));
        }).toList();
    }

    /** Envases usados por el pedido: un envase por plato cuando es para llevar. */
    static int packagingUnits(Pedido p, List<DetallePedido> lines, Map<String, Producto> productById) {
        if (p.getModalidad() != Modalidad.PARA_LLEVAR) {
            return 0;
        }
        return lines.stream()
                .filter(l -> productById.containsKey(l.getProductoId())
                        && productById.get(l.getProductoId()).getCategoria() == Categoria.PLATOS)
                .mapToInt(DetallePedido::getCantidad).sum();
    }

    private static String nameOf(Map<String, Producto> productById, String id) {
        Producto p = productById.get(id);
        return p == null ? id : p.getNombre();
    }

    private static String plain(BigDecimal value) {
        return value.stripTrailingZeros().toPlainString();
    }
}
