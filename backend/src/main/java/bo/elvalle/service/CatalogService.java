package bo.elvalle.service;

import bo.elvalle.config.AppClock;
import bo.elvalle.domain.Insumo;
import bo.elvalle.domain.PrecioVentaHistorico;
import bo.elvalle.domain.Producto;
import bo.elvalle.domain.Receta;
import bo.elvalle.dto.CatalogDtos.ProductDto;
import bo.elvalle.dto.CatalogDtos.SalePriceChangeDto;
import bo.elvalle.dto.CatalogDtos.SalePriceResult;
import bo.elvalle.error.ApiException;
import bo.elvalle.repository.InsumoRepository;
import bo.elvalle.repository.PrecioVentaHistoricoRepository;
import bo.elvalle.repository.ProductoRepository;
import bo.elvalle.repository.RecetaRepository;
import bo.elvalle.security.AuthUser;
import bo.elvalle.util.CostCalculator;
import java.math.BigDecimal;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Productos, recetas, precios de venta y recálculo de costos. */
@Service
public class CatalogService {
    private final ProductoRepository products;
    private final RecetaRepository recipes;
    private final InsumoRepository insumos;
    private final PrecioVentaHistoricoRepository saleHistory;
    private final UserNames userNames;
    private final AppClock clock;

    public CatalogService(ProductoRepository products, RecetaRepository recipes, InsumoRepository insumos,
                          PrecioVentaHistoricoRepository saleHistory, UserNames userNames, AppClock clock) {
        this.products = products;
        this.recipes = recipes;
        this.insumos = insumos;
        this.saleHistory = saleHistory;
        this.userNames = userNames;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public List<ProductDto> listProducts() {
        Map<String, Insumo> byId = insumoMap();
        Map<String, List<Receta>> recipeByProduct = recipesByProduct(recipes.findAll());
        return products.findAllByOrderByIdAsc().stream()
                .map(p -> toDto(p, recipeByProduct.getOrDefault(p.getId(), List.of()), byId))
                .toList();
    }

    /** Cambia el precio de VENTA. No modifica costos de compra ni recetas. */
    @Transactional
    public SalePriceResult updateSalePrice(String productId, BigDecimal price, AuthUser actor) {
        Producto p = products.findById(productId)
                .orElseThrow(() -> ApiException.notFound("Producto no encontrado."));
        BigDecimal newPrice = CostCalculator.money(price);
        BigDecimal before = p.getPrecioVenta();
        if (newPrice.compareTo(before) == 0) {
            throw ApiException.badRequest("SAME_PRICE", "El nuevo precio es igual al actual.");
        }
        PrecioVentaHistorico change = saleHistory.save(
                new PrecioVentaHistorico(p.getId(), before, newPrice, clock.now(), actor.id()));
        p.setPrecioVenta(newPrice);
        p.setMargenBruto(CostCalculator.margin(newPrice, p.getCostoBase()));
        ProductDto dto = toDto(p, recipes.findByProductoIdIn(List.of(p.getId())), insumoMap());
        return new SalePriceResult(dto, new SalePriceChangeDto(p.getId(), before, newPrice,
                clock.offset(change.getRegistradoEn()), actor.nombre()));
    }

    @Transactional(readOnly = true)
    public List<SalePriceChangeDto> salePriceHistory() {
        List<PrecioVentaHistorico> rows = saleHistory.findAllByOrderByRegistradoEnDescIdDesc();
        Map<Integer, String> names = userNames.of(rows.stream().map(PrecioVentaHistorico::getUsuarioId).toList());
        return rows.stream().map(h -> new SalePriceChangeDto(h.getProductoId(), h.getPrecioAnterior(),
                h.getPrecioNuevo(), clock.offset(h.getRegistradoEn()), names.get(h.getUsuarioId()))).toList();
    }

    /**
     * Recalcula costo de receta (productos.costo_base) y margen (productos.margen_bruto)
     * de los productos que usan alguno de los insumos indicados. Nunca toca precio_venta.
     */
    @Transactional
    public void recalculateCostsForIngredient(String insumoId) {
        Map<String, Insumo> byId = insumoMap();
        List<String> productIds = recipes.findByInsumoId(insumoId).stream().map(Receta::getProductoId).toList();
        Map<String, List<Receta>> recipeByProduct = recipesByProduct(recipes.findByProductoIdIn(productIds));
        for (Producto p : products.findAllById(productIds)) {
            BigDecimal cost = CostCalculator.recipeCost(
                    recipeByProduct.getOrDefault(p.getId(), List.of()), id -> currentCost(byId, id));
            p.setCostoBase(cost);
            p.setMargenBruto(CostCalculator.margin(p.getPrecioVenta(), cost));
        }
    }

    ProductDto toDto(Producto p, Collection<Receta> recipe, Map<String, Insumo> byId) {
        Map<String, BigDecimal> quantities = new LinkedHashMap<>();
        recipe.stream().sorted((a, b) -> a.getInsumoId().compareTo(b.getInsumoId()))
                .forEach(r -> quantities.put(r.getInsumoId(), r.getCantidad()));
        BigDecimal baseCost = CostCalculator.recipeCost(recipe, id -> {
            Insumo i = byId.get(id);
            return i == null ? null : i.getCostoInicialUnitario();
        });
        return new ProductDto(p.getId(), p.getNombre(), p.getCategoria(), p.getArea(), p.getPrecioVenta(),
                baseCost, p.getCostoBase(), p.getMargenBruto(), quantities);
    }

    static BigDecimal currentCost(Map<String, Insumo> byId, String id) {
        Insumo i = byId.get(id);
        return i == null ? null : i.getCostoUnitarioActual();
    }

    private Map<String, Insumo> insumoMap() {
        return insumos.findAll().stream().collect(Collectors.toMap(Insumo::getId, Function.identity()));
    }

    static Map<String, List<Receta>> recipesByProduct(Collection<Receta> all) {
        return all.stream().collect(Collectors.groupingBy(Receta::getProductoId));
    }
}
