package bo.elvalle.controller;

import bo.elvalle.dto.InventoryDtos.IngredientDto;
import bo.elvalle.dto.InventoryDtos.MovementDto;
import bo.elvalle.dto.InventoryDtos.MovementRequest;
import bo.elvalle.dto.InventoryDtos.MovementResult;
import bo.elvalle.dto.InventoryDtos.PurchaseCostChangeDto;
import bo.elvalle.dto.InventoryDtos.PurchaseCostRequest;
import bo.elvalle.dto.InventoryDtos.PurchaseCostResult;
import bo.elvalle.dto.InventoryDtos.StockAlertDto;
import bo.elvalle.dto.InventoryDtos.StockLevelDto;
import bo.elvalle.dto.InventoryDtos.WasteDto;
import bo.elvalle.security.AuthUser;
import bo.elvalle.service.InventoryService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
public class InventoryController {
    private final InventoryService inventory;

    public InventoryController(InventoryService inventory) {
        this.inventory = inventory;
    }

    @GetMapping("/api/ingredients")
    @PreAuthorize("hasRole('ADMIN')")
    public List<IngredientDto> ingredients() {
        return inventory.listIngredients();
    }

    @GetMapping("/api/ingredients/purchase-history")
    @PreAuthorize("hasRole('ADMIN')")
    public List<PurchaseCostChangeDto> purchaseHistory() {
        return inventory.purchaseHistory();
    }

    @PatchMapping("/api/ingredients/{id}/purchase-cost")
    @PreAuthorize("hasRole('ADMIN')")
    public PurchaseCostResult updatePurchaseCost(@PathVariable String id, @Valid @RequestBody PurchaseCostRequest req) {
        return inventory.updatePurchaseCost(id, req.cost(), req.note());
    }

    /** Existencias sin costos: el punto de venta valida disponibilidad con ellas. */
    @GetMapping("/api/inventory/stock")
    @PreAuthorize("hasAnyRole('ADMIN','CAJERO')")
    public List<StockLevelDto> stock() {
        return inventory.stockLevels();
    }

    /** Movimientos manuales y mermas; con includeSales=true incluye las salidas por venta. */
    @GetMapping("/api/inventory/movements")
    @PreAuthorize("hasRole('ADMIN')")
    public List<MovementDto> movements(@RequestParam(defaultValue = "false") boolean includeSales) {
        return inventory.listMovements(includeSales);
    }

    @PostMapping("/api/inventory/movements")
    @PreAuthorize("hasRole('ADMIN')")
    @ResponseStatus(HttpStatus.CREATED)
    public MovementResult recordMovement(@Valid @RequestBody MovementRequest req,
                                         @AuthenticationPrincipal AuthUser actor) {
        return inventory.recordMovement(req, actor);
    }

    @GetMapping("/api/inventory/waste")
    @PreAuthorize("hasRole('ADMIN')")
    public List<WasteDto> waste() {
        return inventory.listWaste();
    }

    @GetMapping("/api/alerts")
    @PreAuthorize("hasRole('ADMIN')")
    public List<StockAlertDto> alerts() {
        return inventory.activeAlerts();
    }
}
