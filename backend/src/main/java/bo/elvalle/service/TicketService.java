package bo.elvalle.service;

import bo.elvalle.config.AppClock;
import bo.elvalle.domain.Area;
import bo.elvalle.domain.Comanda;
import bo.elvalle.domain.DetallePedido;
import bo.elvalle.domain.EstadoComanda;
import bo.elvalle.domain.EstadoPedido;
import bo.elvalle.domain.Pedido;
import bo.elvalle.domain.Producto;
import bo.elvalle.domain.Rol;
import bo.elvalle.dto.OrderDtos.TicketDto;
import bo.elvalle.dto.OrderDtos.TicketLineDto;
import bo.elvalle.error.ApiException;
import bo.elvalle.repository.ComandaRepository;
import bo.elvalle.repository.DetallePedidoRepository;
import bo.elvalle.repository.PedidoRepository;
import bo.elvalle.repository.ProductoRepository;
import bo.elvalle.security.AuthUser;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Comandas de Cocina y Barra. Flujo PENDIENTE -> EN_PREPARACION -> LISTO,
 * sin retroceso: una comanda LISTA no puede volver a cambiar.
 */
@Service
public class TicketService {
    private final ComandaRepository comandas;
    private final PedidoRepository pedidos;
    private final DetallePedidoRepository detalles;
    private final ProductoRepository products;
    private final AppClock clock;

    public TicketService(ComandaRepository comandas, PedidoRepository pedidos, DetallePedidoRepository detalles,
                         ProductoRepository products, AppClock clock) {
        this.comandas = comandas;
        this.pedidos = pedidos;
        this.detalles = detalles;
        this.products = products;
        this.clock = clock;
    }

    /** ADMIN ve ambas áreas; COCINA solo Cocina; BARRA solo Barra. */
    public static void requireArea(AuthUser user, Area area) {
        boolean allowed = user.rol() == Rol.ADMIN
                || (user.rol() == Rol.COCINA && area == Area.COCINA)
                || (user.rol() == Rol.BARRA && area == Area.BARRA);
        if (!allowed) {
            throw ApiException.forbidden("Tu rol no tiene acceso a las comandas de " + area.json() + ".");
        }
    }

    /** Comandas activas y las completadas hoy. */
    @Transactional(readOnly = true)
    public List<TicketDto> list(Area area, AuthUser user) {
        requireArea(user, area);
        List<Comanda> rows = comandas.findVisibles(area, clock.today().atStartOfDay());
        return toDtos(rows);
    }

    @Transactional
    public TicketDto advance(String pedidoId, Area area, AuthUser user) {
        requireArea(user, area);
        Comanda c = comandas.findForUpdate(pedidoId, area)
                .orElseThrow(() -> ApiException.notFound("Comanda no encontrada."));
        EstadoComanda next = c.getEstado().next();
        if (next == null) {
            throw ApiException.conflict("TICKET_COMPLETED", "La comanda ya está completada y no puede cambiar.");
        }
        c.setEstado(next);
        c.setActualizadoEn(clock.now());
        updateOrderStatus(pedidoId);
        return toDtos(List.of(c)).getFirst();
    }

    /** pedidos.estado se deriva de sus comandas. */
    private void updateOrderStatus(String pedidoId) {
        Pedido p = pedidos.findById(pedidoId).orElseThrow();
        List<Comanda> all = comandas.findByPedidoIdIn(List.of(pedidoId));
        boolean allReady = all.stream().allMatch(x -> x.getEstado() == EstadoComanda.LISTO);
        boolean allPending = all.stream().allMatch(x -> x.getEstado() == EstadoComanda.PENDIENTE);
        p.setEstado(allReady ? EstadoPedido.LISTO : allPending ? EstadoPedido.PENDIENTE : EstadoPedido.EN_PREPARACION);
    }

    private List<TicketDto> toDtos(List<Comanda> rows) {
        if (rows.isEmpty()) {
            return List.of();
        }
        List<String> ids = rows.stream().map(Comanda::getPedidoId).distinct().toList();
        Map<String, Pedido> pedidoById = pedidos.findAllById(ids).stream()
                .collect(Collectors.toMap(Pedido::getId, Function.identity()));
        Map<String, List<DetallePedido>> linesBy = detalles.findByPedidoIdInOrderByIdAsc(ids).stream()
                .collect(Collectors.groupingBy(DetallePedido::getPedidoId));
        Map<String, Producto> productById = products.findAll().stream()
                .collect(Collectors.toMap(Producto::getId, Function.identity()));

        return rows.stream()
                .filter(c -> pedidoById.containsKey(c.getPedidoId()))
                .map(c -> {
                    Pedido p = pedidoById.get(c.getPedidoId());
                    List<DetallePedido> all = linesBy.getOrDefault(p.getId(), List.of());
                    List<TicketLineDto> lines = all.stream()
                            .filter(l -> productById.containsKey(l.getProductoId())
                                    && productById.get(l.getProductoId()).getArea() == c.getArea())
                            .map(l -> new TicketLineDto(l.getProductoId(),
                                    productById.get(l.getProductoId()).getNombre(), l.getCantidad()))
                            .toList();
                    int packaging = c.getArea() == Area.COCINA ? OrderService.packagingUnits(p, all, productById) : 0;
                    return new TicketDto(p.getId(), c.getArea(), c.getEstado(), clock.offset(c.getActualizadoEn()),
                            clock.offset(p.getFechaHora()), p.getModalidad(), p.getMesa(), p.getNombreCliente(),
                            lines, packaging);
                })
                .sorted(Comparator.comparing(TicketDto::createdAt))
                .toList();
    }
}
