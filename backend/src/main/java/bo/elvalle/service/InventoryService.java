package bo.elvalle.service;

import bo.elvalle.config.AppClock;
import bo.elvalle.config.AppProperties;
import bo.elvalle.config.IdGenerator;
import bo.elvalle.domain.AlertaStock;
import bo.elvalle.domain.EstadoAlerta;
import bo.elvalle.domain.Insumo;
import bo.elvalle.domain.Merma;
import bo.elvalle.domain.MovimientoInventario;
import bo.elvalle.domain.PrecioHistorico;
import bo.elvalle.domain.TipoMovimiento;
import bo.elvalle.dto.InventoryDtos.IngredientDto;
import bo.elvalle.dto.InventoryDtos.MovementDto;
import bo.elvalle.dto.InventoryDtos.MovementRequest;
import bo.elvalle.dto.InventoryDtos.MovementResult;
import bo.elvalle.dto.InventoryDtos.PurchaseCostChangeDto;
import bo.elvalle.dto.InventoryDtos.PurchaseCostResult;
import bo.elvalle.dto.InventoryDtos.StockAlertDto;
import bo.elvalle.dto.InventoryDtos.StockLevelDto;
import bo.elvalle.dto.InventoryDtos.WasteDto;
import bo.elvalle.error.ApiException;
import bo.elvalle.repository.AlertaStockRepository;
import bo.elvalle.repository.InsumoRepository;
import bo.elvalle.repository.MermaRepository;
import bo.elvalle.repository.MovimientoInventarioRepository;
import bo.elvalle.repository.PrecioHistoricoRepository;
import bo.elvalle.security.AuthUser;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Collection;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Insumos, existencias, precios de compra, movimientos manuales, mermas y alertas. */
@Service
public class InventoryService {
    private static final int HISTORY_LIMIT = 200;

    private final InsumoRepository insumos;
    private final MovimientoInventarioRepository movements;
    private final MermaRepository mermas;
    private final PrecioHistoricoRepository purchaseHistory;
    private final AlertaStockRepository alerts;
    private final StockAlertService alertService;
    private final CatalogService catalog;
    private final IdGenerator ids;
    private final UserNames userNames;
    private final AppClock clock;
    private final String packagingId;

    public InventoryService(InsumoRepository insumos, MovimientoInventarioRepository movements,
                            MermaRepository mermas, PrecioHistoricoRepository purchaseHistory,
                            AlertaStockRepository alerts, StockAlertService alertService, CatalogService catalog,
                            IdGenerator ids, UserNames userNames, AppClock clock, AppProperties props) {
        this.insumos = insumos;
        this.movements = movements;
        this.mermas = mermas;
        this.purchaseHistory = purchaseHistory;
        this.alerts = alerts;
        this.alertService = alertService;
        this.catalog = catalog;
        this.ids = ids;
        this.userNames = userNames;
        this.clock = clock;
        this.packagingId = props.packagingIngredientId();
    }

    public String packagingId() {
        return packagingId;
    }

    @Transactional(readOnly = true)
    public List<IngredientDto> listIngredients() {
        return insumos.findAllByOrderByIdAsc().stream().map(this::toDto).toList();
    }

    @Transactional(readOnly = true)
    public List<StockLevelDto> stockLevels() {
        return insumos.findAllByOrderByIdAsc().stream()
                .map(i -> new StockLevelDto(i.getId(), i.getNombre(), i.getUnidad(), i.getStockActual(),
                        i.getStockMinimo(), i.getId().equals(packagingId)))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<PurchaseCostChangeDto> purchaseHistory() {
        return purchaseHistory.findAllRecientes().stream().map(this::toDto).toList();
    }

    /**
     * Registra un nuevo precio de COMPRA en precios_historicos, actualiza el costo
     * vigente del insumo y recalcula costos y márgenes. Nunca cambia precios de venta.
     */
    @Transactional
    public PurchaseCostResult updatePurchaseCost(String insumoId, BigDecimal cost, String note) {
        Insumo insumo = insumos.findForUpdate(insumoId)
                .orElseThrow(() -> ApiException.notFound("Insumo no encontrado."));
        BigDecimal newCost = cost.setScale(4, RoundingMode.HALF_UP);
        if (newCost.signum() <= 0) {
            throw ApiException.badRequest("INVALID_COST", "El costo debe ser mayor a cero.");
        }
        BigDecimal before = insumo.getCostoUnitarioActual();
        if (newCost.compareTo(before) == 0) {
            throw ApiException.badRequest("SAME_COST", "El nuevo costo es igual al actual.");
        }
        PrecioHistorico change = purchaseHistory.save(new PrecioHistorico(ids.nextPrecioHistoricoId(),
                clock.today(), newCost, blankToNull(note), insumo.getId(), before, clock.now()));
        insumo.setCostoUnitarioActual(newCost);
        catalog.recalculateCostsForIngredient(insumo.getId());
        return new PurchaseCostResult(toDto(insumo), toDto(change));
    }

    @Transactional(readOnly = true)
    public List<MovementDto> listMovements(boolean includeSales) {
        Collection<TipoMovimiento> types = includeSales
                ? EnumSet.allOf(TipoMovimiento.class)
                : EnumSet.of(TipoMovimiento.ENTRADA, TipoMovimiento.AJUSTE_SALIDA, TipoMovimiento.MERMA);
        List<MovimientoInventario> rows =
                movements.findByTipoInOrderByFechaHoraDescIdDesc(types, PageRequest.of(0, HISTORY_LIMIT));
        Map<Integer, String> names = userNames.of(rows.stream().map(MovimientoInventario::getUsuarioId).toList());
        return rows.stream().map(m -> toDto(m, names)).toList();
    }

    /**
     * Movimiento manual: ENTRADA suma; AJUSTE_SALIDA y MERMA restan. Una MERMA
     * se registra también en la tabla mermas. Las ventas solo las genera un pedido.
     */
    @Transactional
    public MovementResult recordMovement(MovementRequest req, AuthUser actor) {
        if (req.type() == TipoMovimiento.VENTA) {
            throw ApiException.badRequest("INVALID_MOVEMENT",
                    "Las salidas por venta se registran automáticamente con cada pedido.");
        }
        Insumo insumo = insumos.findForUpdate(req.ingredientId())
                .orElseThrow(() -> ApiException.notFound("Insumo no encontrado."));
        BigDecimal quantity = req.quantity().setScale(2, RoundingMode.HALF_UP);
        BigDecimal signed = req.type() == TipoMovimiento.ENTRADA ? quantity : quantity.negate();
        BigDecimal result = insumo.getStockActual().add(signed);
        if (result.signum() < 0) {
            throw ApiException.conflict("INSUFFICIENT_STOCK", "Stock insuficiente para esa salida. Disponible: "
                    + insumo.getStockActual().stripTrailingZeros().toPlainString() + " " + insumo.getUnidad().json() + ".");
        }
        String reason = req.reason().trim();
        String mermaId = null;
        if (req.type() == TipoMovimiento.MERMA) {
            mermaId = mermas.save(new Merma(ids.nextMermaId(), clock.today(), quantity, reason, insumo.getId())).getId();
        }
        insumo.setStockActual(result);
        MovimientoInventario m = movements.save(new MovimientoInventario(clock.now(), req.type(), signed, result,
                reason, insumo.getId(), null, mermaId, actor.id()));
        alertService.evaluate(insumo);
        return new MovementResult(toDto(insumo), toDto(m, Map.of(actor.id(), actor.nombre())));
    }

    @Transactional(readOnly = true)
    public List<WasteDto> listWaste() {
        return mermas.findAllByOrderByFechaDescIdDesc(PageRequest.of(0, HISTORY_LIMIT)).stream()
                .map(w -> new WasteDto(w.getId(), w.getInsumoId(), w.getFecha(), w.getCantidadPerdida(), w.getMotivo()))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<StockAlertDto> activeAlerts() {
        Map<String, Insumo> byId = insumos.findAll().stream()
                .collect(Collectors.toMap(Insumo::getId, Function.identity()));
        return alerts.findByEstadoOrderByFechaAlertaDesc(EstadoAlerta.ACTIVA).stream()
                .filter(a -> byId.containsKey(a.getInsumoId()))
                .map(a -> toDto(a, byId.get(a.getInsumoId())))
                .toList();
    }

    IngredientDto toDto(Insumo i) {
        return new IngredientDto(i.getId(), i.getNombre(), i.getUnidad(), i.getStockActual(), i.getStockMinimo(),
                i.getCostoUnitarioActual(), i.getCostoInicialUnitario(), i.getStockInicial(), i.getProveedorId(),
                i.getId().equals(packagingId));
    }

    private PurchaseCostChangeDto toDto(PrecioHistorico p) {
        return new PurchaseCostChangeDto(p.getId(), p.getInsumoId(), p.getPrecioAnterior(), p.getPrecioUnitario(),
                p.getFecha(), clock.offset(p.getRegistradoEn()), p.getObservacion());
    }

    private MovementDto toDto(MovimientoInventario m, Map<Integer, String> names) {
        return new MovementDto(m.getId(), m.getInsumoId(), m.getTipo(), m.getCantidad(), m.getStockResultante(),
                m.getMotivo(), names.get(m.getUsuarioId()), m.getPedidoId(), clock.offset(m.getFechaHora()));
    }

    private StockAlertDto toDto(AlertaStock a, Insumo i) {
        return new StockAlertDto(a.getId(), i.getId(), i.getNombre(), i.getUnidad(), a.getStockRegistrado(),
                i.getStockActual(), i.getStockMinimo(), a.getEstado(), clock.offset(a.getFechaAlerta()));
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}
