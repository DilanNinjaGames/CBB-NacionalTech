package bo.elvalle.service;

import bo.elvalle.domain.Proveedor;
import bo.elvalle.dto.SupplierDtos.SupplierDto;
import bo.elvalle.dto.SupplierDtos.SupplierRequest;
import bo.elvalle.error.ApiException;
import bo.elvalle.repository.ProveedorRepository;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Proveedores. No se eliminan: el esquema borra en cascada sus insumos, por eso
 * un proveedor que ya no se usa se marca como inactivo.
 */
@Service
public class SupplierService {
    private static final Pattern CODE = Pattern.compile("^PROV-(\\d+)$");

    private final ProveedorRepository suppliers;

    public SupplierService(ProveedorRepository suppliers) {
        this.suppliers = suppliers;
    }

    @Transactional(readOnly = true)
    public List<SupplierDto> list() {
        return suppliers.findAllByOrderByIdAsc().stream().map(SupplierService::toDto).toList();
    }

    @Transactional
    public SupplierDto create(SupplierRequest req) {
        Proveedor p = new Proveedor();
        p.setId(nextCode());
        apply(p, req);
        return toDto(suppliers.save(p));
    }

    @Transactional
    public SupplierDto update(String id, SupplierRequest req) {
        Proveedor p = suppliers.findById(id).orElseThrow(() -> ApiException.notFound("Proveedor no encontrado."));
        apply(p, req);
        return toDto(p);
    }

    private static void apply(Proveedor p, SupplierRequest req) {
        p.setNombre(req.name().trim());
        p.setTelefono(req.phone() == null || req.phone().isBlank() ? null : req.phone().trim());
        if (req.active() != null) {
            p.setActivo(req.active());
        }
    }

    private String nextCode() {
        int max = 0;
        for (Proveedor p : suppliers.findAll()) {
            Matcher m = CODE.matcher(p.getId());
            if (m.matches()) {
                max = Math.max(max, Integer.parseInt(m.group(1)));
            }
        }
        return "PROV-%02d".formatted(max + 1);
    }

    static SupplierDto toDto(Proveedor p) {
        return new SupplierDto(p.getId(), p.getNombre(), p.getTelefono(), p.isActivo());
    }
}
