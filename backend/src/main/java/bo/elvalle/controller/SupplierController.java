package bo.elvalle.controller;

import bo.elvalle.dto.SupplierDtos.SupplierDto;
import bo.elvalle.dto.SupplierDtos.SupplierRequest;
import bo.elvalle.service.SupplierService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/suppliers")
@PreAuthorize("hasRole('ADMIN')")
public class SupplierController {
    private final SupplierService suppliers;

    public SupplierController(SupplierService suppliers) {
        this.suppliers = suppliers;
    }

    @GetMapping
    public List<SupplierDto> list() {
        return suppliers.list();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public SupplierDto create(@Valid @RequestBody SupplierRequest req) {
        return suppliers.create(req);
    }

    @PatchMapping("/{id}")
    public SupplierDto update(@PathVariable String id, @Valid @RequestBody SupplierRequest req) {
        return suppliers.update(id, req);
    }
}
