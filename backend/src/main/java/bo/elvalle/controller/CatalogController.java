package bo.elvalle.controller;

import bo.elvalle.dto.CatalogDtos.ProductDto;
import bo.elvalle.dto.CatalogDtos.SalePriceChangeDto;
import bo.elvalle.dto.CatalogDtos.SalePriceRequest;
import bo.elvalle.dto.CatalogDtos.SalePriceResult;
import bo.elvalle.security.AuthUser;
import bo.elvalle.service.CatalogService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/products")
public class CatalogController {
    private final CatalogService catalog;

    public CatalogController(CatalogService catalog) {
        this.catalog = catalog;
    }

    /** Productos con sus recetas. Todos los roles los necesitan para operar. */
    @GetMapping
    @PreAuthorize("hasAnyRole('ADMIN','CAJERO','COCINA','BARRA')")
    public List<ProductDto> list() {
        return catalog.listProducts();
    }

    @PatchMapping("/{id}/price")
    @PreAuthorize("hasRole('ADMIN')")
    public SalePriceResult updatePrice(@PathVariable String id, @Valid @RequestBody SalePriceRequest req,
                                       @AuthenticationPrincipal AuthUser actor) {
        return catalog.updateSalePrice(id, req.price(), actor);
    }

    @GetMapping("/price-history")
    @PreAuthorize("hasRole('ADMIN')")
    public List<SalePriceChangeDto> priceHistory() {
        return catalog.salePriceHistory();
    }
}
