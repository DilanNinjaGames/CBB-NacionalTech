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
 * Guion oficial de la demo contra la API real: cambio del precio de compra de la
 * carne, tres pedidos y saldos esperados 440 g / 500 g / 44 / 92.
 */
class DemoFlowTest extends ApiTestSupport {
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
    void officialDemoScriptProducesExpectedStockAndKeepsSalePrices() throws Exception {
        Map<String, BigDecimal> pricesBefore = prices();
        assertThat(pricesBefore.get("PROD-01")).isEqualByComparingTo("28");
        assertThat(pricesBefore.get("PROD-02")).isEqualByComparingTo("35");
        assertThat(pricesBefore.get("PROD-03")).isEqualByComparingTo("22");
        assertThat(pricesBefore.get("PROD-04")).isEqualByComparingTo("10");
        assertThat(pricesBefore.get("PROD-05")).isEqualByComparingTo("8");

        // 1. Carne: Bs 48/kg -> 56/kg. Recalcula costos; los precios de venta no cambian.
        call(patch("/api/ingredients/INS-01/purchase-cost"), admin, Map.of("cost", 0.056, "note", "Demo"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.change.before").value(0.048))
                .andExpect(jsonPath("$.change.after").value(0.056));
        assertThat(prices()).isEqualTo(pricesBefore);
        JsonNode classic = null;
        for (JsonNode p : getJson("/api/products", admin)) {
            if (p.get("id").asText().equals("PROD-01")) classic = p;
        }
        assertThat(classic.get("baseCost").decimalValue()).isEqualByComparingTo("11.40");
        assertThat(classic.get("currentCost").decimalValue()).isEqualByComparingTo("12.52");

        // 2-4. Los tres pedidos del guion.
        String o1 = read(call(post("/api/orders"), caja, Map.of("mode", "mesa", "table", "Mesa 3",
                "items", Map.of("PROD-01", 6, "PROD-04", 4))).andExpect(status().isCreated())).get("id").asText();
        call(post("/api/orders"), caja, Map.of("mode", "para_llevar", "customerName", "Carla", "customerNit", 1234567,
                "items", Map.of("PROD-01", 4, "PROD-03", 4, "PROD-05", 2)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.areas.length()").value(2));
        call(post("/api/orders"), caja, Map.of("mode", "mesa", "table", "Mesa 1",
                "items", Map.of("PROD-03", 2, "PROD-04", 2, "PROD-05", 2))).andExpect(status().isCreated());
        assertThat(o1).isEqualTo("101");

        Map<String, BigDecimal> s = stock();
        assertThat(s.get("INS-01")).isEqualByComparingTo("440");
        assertThat(s.get("INS-02")).isEqualByComparingTo("500");
        assertThat(s.get("INS-03")).isEqualByComparingTo("44");
        assertThat(s.get("INS-04")).isEqualByComparingTo("92");

        // Reporte: 8 envases y costos congelados.
        JsonNode summary = getJson("/api/reports/summary", admin);
        assertThat(summary.get("orders").asInt()).isEqualTo(3);
        assertThat(summary.get("packagingUnits").asInt()).isEqualTo(8);
        // 6×28 + 4×10 = 208 · 4×28 + 4×22 + 2×8 = 216 · 2×22 + 2×10 + 2×8 = 80
        assertThat(summary.get("sales").decimalValue()).isEqualByComparingTo("504");

        // Alertas: carne y naranja bajo el mínimo; soda disponible.
        JsonNode alerts = getJson("/api/alerts", admin);
        assertThat(alerts.findValuesAsText("ingredientId")).containsExactlyInAnyOrder("INS-01", "INS-02");

        // Indicadores de riesgo explicables.
        JsonNode risks = getJson("/api/analysis/risks", admin).get("risks");
        JsonNode beef = null;
        for (JsonNode r : risks) {
            if (r.get("key").asText().equals("AGOTAMIENTO:INS-01")) beef = r;
        }
        assertThat(beef).isNotNull();
        assertThat(beef.get("level").asText()).isEqualTo("ALTO");
        assertThat(beef.get("evidence").size()).isGreaterThan(3);
        assertThat(beef.get("sources").size()).isGreaterThan(0);
        assertThat(beef.get("review").get("status").asText()).isEqualTo("pendiente");
        assertThat(risks.findValuesAsText("key")).contains("DEMANDA:PROD-01")
                .anyMatch(k -> k.startsWith("PRECIO_COMPRA:INS-01:"));

        call(put("/api/analysis/risks/AGOTAMIENTO:INS-01/review"), admin, Map.of("status", "atendido"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("atendido"));
        call(put("/api/analysis/risks/NO-EXISTE/review"), admin, Map.of("status", "atendido"))
                .andExpect(status().isNotFound());
    }

}
