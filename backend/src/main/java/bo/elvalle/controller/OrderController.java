package bo.elvalle.controller;

import bo.elvalle.config.AppClock;
import bo.elvalle.domain.Area;
import bo.elvalle.dto.OrderDtos.OrderDto;
import bo.elvalle.dto.OrderDtos.OrderReceiptDto;
import bo.elvalle.dto.OrderDtos.OrderRequest;
import bo.elvalle.dto.OrderDtos.TicketDto;
import bo.elvalle.security.AuthUser;
import bo.elvalle.service.OrderService;
import bo.elvalle.service.TicketService;
import jakarta.validation.Valid;
import java.time.LocalDate;
import java.util.List;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
public class OrderController {
    private final OrderService orders;
    private final TicketService tickets;
    private final AppClock clock;

    public OrderController(OrderService orders, TicketService tickets, AppClock clock) {
        this.orders = orders;
        this.tickets = tickets;
        this.clock = clock;
    }

    /** Registro transaccional del pedido: descuenta inventario y crea las comandas. */
    @PostMapping("/api/orders")
    @PreAuthorize("hasAnyRole('ADMIN','CAJERO')")
    @ResponseStatus(HttpStatus.CREATED)
    public OrderReceiptDto create(@Valid @RequestBody OrderRequest req, @AuthenticationPrincipal AuthUser actor) {
        return orders.create(req, actor);
    }

    /** Pedidos de una jornada (por defecto, hoy), con costos. */
    @GetMapping("/api/orders")
    @PreAuthorize("hasRole('ADMIN')")
    public List<OrderDto> list(@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
                               LocalDate date) {
        return orders.listByDate(date == null ? clock.today() : date);
    }

    @GetMapping("/api/orders/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public OrderDto get(@PathVariable String id) {
        return orders.get(id);
    }

    /** Comandas de un área. ADMIN ve ambas; COCINA y BARRA solo la suya. */
    @GetMapping("/api/tickets")
    @PreAuthorize("hasAnyRole('ADMIN','COCINA','BARRA')")
    public List<TicketDto> tickets(@RequestParam String area, @AuthenticationPrincipal AuthUser user) {
        return tickets.list(Area.from(area), user);
    }

    /** Avanza la comanda al siguiente estado. Nunca retrocede; una comanda LISTA no cambia. */
    @PostMapping("/api/tickets/{orderId}/{area}/advance")
    @PreAuthorize("hasAnyRole('ADMIN','COCINA','BARRA')")
    public TicketDto advance(@PathVariable String orderId, @PathVariable String area,
                             @AuthenticationPrincipal AuthUser user) {
        return tickets.advance(orderId, Area.from(area), user);
    }
}
