package bo.elvalle;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import bo.elvalle.domain.Rol;
import bo.elvalle.repository.PedidoRepository;
import com.fasterxml.jackson.databind.JsonNode;
import java.math.BigDecimal;
import java.util.HashMap;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

/**
 * Reglas de pedidos, comandas y movimientos manuales.
 */
class OrderRulesTest extends ApiTestSupport {
    @Autowired
    PedidoRepository pedidos;

    private String admin;
    private String caja;

    @BeforeEach
    void setUp() throws Exception {
        if (users.findByUsername("admin").isEmpty()) {
            createUser("admin", Rol.ADMIN, true);
            createUser("caja", Rol.CAJERO, true);
            createUser("cocina", Rol.COCINA, true);
        }
        admin = login("admin");
        caja = login("caja");
    }

    private Map<String, BigDecimal> stock() throws Exception {
        Map<String, BigDecimal> out = new HashMap<>();
        for (JsonNode i : getJson("/api/inventory/stock", caja)) {
            out.put(i.get("id").asText(), i.get("stock").decimalValue());
        }
        return out;
    }

    private Map<String, BigDecimal> prices() throws Exception {
        Map<String, BigDecimal> out = new HashMap<>();
        for (JsonNode p : getJson("/api/products", admin)) {
            out.put(p.get("id").asText(), p.get("price").decimalValue());
        }
        return out;
    }

    @Test
    void orderWithoutStockIsRejectedAndNothingIsSaved() throws Exception {
        Map<String, BigDecimal> before = stock();
        long ordersBefore = pedidos.count();
        call(post("/api/orders"), caja, Map.of("mode", "para_llevar", "items", Map.of("PROD-02", 30)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("INSUFFICIENT_STOCK"));
        assertThat(stock()).isEqualTo(before);
        assertThat(pedidos.count()).isEqualTo(ordersBefore);

        call(post("/api/orders"), caja, Map.of("mode", "mesa", "items", Map.of("PROD-01", 1)))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("TABLE_REQUIRED"));
        call(post("/api/orders"), caja, Map.of("mode", "mesa", "table", "Mesa 1", "items", Map.of()))
                .andExpect(status().isBadRequest());
    }

    @Test
    void ticketsOnlyMoveForwardAndListoIsFinal() throws Exception {
        String cocina = login("cocina");
        String id = read(call(post("/api/orders"), caja, Map.of("mode", "mesa", "table", "Mesa 4",
                "items", Map.of("PROD-03", 1))).andExpect(status().isCreated())).get("id").asText();
        String url = "/api/tickets/" + id + "/cocina/advance";
        call(post(url), cocina, null).andExpect(jsonPath("$.status").value("en_preparacion"));
        call(post(url), cocina, null).andExpect(jsonPath("$.status").value("listo"));
        call(post(url), cocina, null).andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("TICKET_COMPLETED"));
        call(post("/api/tickets/" + id + "/barra/advance"), admin, null).andExpect(status().isNotFound());
        assertThat(pedidos.findById(id).orElseThrow().getEstado().name()).isEqualTo("LISTO");
    }

    @Test
    void wasteIsRecordedInMermasAndCannotExceedStock() throws Exception {
        BigDecimal tomato = stock().get("INS-09");
        JsonNode result = read(call(post("/api/inventory/movements"), admin, Map.of("ingredientId", "INS-09",
                "type", "merma", "quantity", 250, "reason", "Tomate dañado"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.movement.quantity").value(-250)));
        assertThat(result.get("ingredient").get("stock").decimalValue())
                .isEqualByComparingTo(tomato.subtract(BigDecimal.valueOf(250)));
        assertThat(getJson("/api/inventory/waste", admin).findValuesAsText("ingredientId")).contains("INS-09");
        call(post("/api/inventory/movements"), admin, Map.of("ingredientId", "INS-09", "type", "ajuste_salida",
                "quantity", 999999, "reason", "Error")).andExpect(status().isConflict());
        call(post("/api/inventory/movements"), admin, Map.of("ingredientId", "INS-09", "type", "venta",
                "quantity", 1, "reason", "No permitido")).andExpect(status().isBadRequest());
    }
}
