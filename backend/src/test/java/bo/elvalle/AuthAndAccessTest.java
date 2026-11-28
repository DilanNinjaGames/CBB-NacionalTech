package bo.elvalle;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import bo.elvalle.domain.Rol;
import bo.elvalle.domain.Usuario;
import com.fasterxml.jackson.databind.JsonNode;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** Autenticación, usuarios inactivos, gestión de usuarios y permisos por rol. */
class AuthAndAccessTest extends ApiTestSupport {
    private Usuario admin;

    @BeforeEach
    void setUp() {
        if (users.findByUsername("admin").isEmpty()) {
            admin = createUser("admin", Rol.ADMIN, true);
            createUser("caja", Rol.CAJERO, true);
            createUser("cocina", Rol.COCINA, true);
            createUser("barra", Rol.BARRA, true);
            createUser("inactivo", Rol.CAJERO, false);
            createUser("proveedor", Rol.PROVEEDOR, true);
        } else {
            admin = users.findByUsername("admin").orElseThrow();
        }
    }

    @Test
    void loginReturnsTokenAndNeverExposesPasswordHash() throws Exception {
        String body = call(post("/api/auth/login"), null, Map.of("username", "ADMIN ", "password", PASSWORD))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.role").value("ADMIN"))
                .andReturn().getResponse().getContentAsString();
        assertThat(body).doesNotContain("password").doesNotContain("$2a$");
        String token = json.readTree(body).get("token").asText();
        call(get("/api/auth/me"), token, null).andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("admin"));
        String list = call(get("/api/users"), token, null).andReturn().getResponse().getContentAsString();
        assertThat(list).doesNotContain("password").doesNotContain("$2a$");
    }

    @Test
    void wrongPasswordAndUnknownUserGiveTheSameError() throws Exception {
        call(post("/api/auth/login"), null, Map.of("username", "admin", "password", "incorrecta"))
                .andExpect(status().isUnauthorized()).andExpect(jsonPath("$.code").value("INVALID_CREDENTIALS"));
        call(post("/api/auth/login"), null, Map.of("username", "nadie", "password", "incorrecta"))
                .andExpect(status().isUnauthorized()).andExpect(jsonPath("$.code").value("INVALID_CREDENTIALS"));
    }

    @Test
    void inactiveUserCannotLogIn() throws Exception {
        call(post("/api/auth/login"), null, Map.of("username", "inactivo", "password", PASSWORD))
                .andExpect(status().isForbidden()).andExpect(jsonPath("$.code").value("USER_INACTIVE"));
    }

    @Test
    void roleWithoutAppAccessCannotLogIn() throws Exception {
        call(post("/api/auth/login"), null, Map.of("username", "proveedor", "password", PASSWORD))
                .andExpect(status().isForbidden()).andExpect(jsonPath("$.code").value("ROLE_WITHOUT_ACCESS"));
    }

    @Test
    void deactivatingAUserCutsAnOpenSessionImmediately() throws Exception {
        String adminToken = login("admin");
        Usuario temp = createUser("temporal", Rol.CAJERO, true);
        String tempToken = login("temporal");
        call(get("/api/inventory/stock"), tempToken, null).andExpect(status().isOk());

        call(patch("/api/users/" + temp.getId() + "/status"), adminToken, Map.of("active", false))
                .andExpect(status().isOk()).andExpect(jsonPath("$.active").value(false));

        call(get("/api/inventory/stock"), tempToken, null)
                .andExpect(status().isUnauthorized()).andExpect(jsonPath("$.code").value("USER_INACTIVE"));
    }

    @Test
    void requestsWithoutOrWithInvalidTokenAreRejected() throws Exception {
        call(get("/api/products"), null, null)
                .andExpect(status().isUnauthorized()).andExpect(jsonPath("$.code").value("UNAUTHENTICATED"));
        call(get("/api/products"), "token.invalido.x", null)
                .andExpect(status().isUnauthorized()).andExpect(jsonPath("$.code").value("INVALID_SESSION"));
    }

    @Test
    void thereIsNoPublicRegistration() throws Exception {
        Map<String, Object> user = Map.of("name", "Intruso", "username", "intruso", "email", "i@x.bo",
                "password", "12345678", "role", "ADMIN");
        call(post("/api/users"), null, user).andExpect(status().isUnauthorized());
        call(post("/api/auth/register"), null, user).andExpect(status().isUnauthorized());
        call(post("/api/users"), login("caja"), user).andExpect(status().isForbidden());
        assertThat(users.findByUsername("intruso")).isEmpty();
    }

    @Test
    void adminCreatesUserWhoCanLogInWithHashedPassword() throws Exception {
        String token = login("admin");
        call(post("/api/users"), token, Map.of("name", "Ana Rojas", "username", "Ana.Rojas",
                "email", "ana@elvalle.test", "password", PASSWORD, "role", "BARRA"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.username").value("ana.rojas"))
                .andExpect(jsonPath("$.role").value("BARRA"));
        Usuario saved = users.findByUsername("ana.rojas").orElseThrow();
        assertThat(saved.getPasswordHash()).isNotEqualTo(PASSWORD).startsWith("$2a$");
        assertThat(login("ana.rojas")).isNotBlank();

        call(post("/api/users"), token, Map.of("name", "Otra", "username", "ana.rojas",
                "email", "otra@elvalle.test", "password", PASSWORD, "role", "CAJERO"))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("USERNAME_TAKEN"));
        call(post("/api/users"), token, Map.of("name", "Prov", "username", "prov2",
                "email", "prov2@elvalle.test", "password", PASSWORD, "role", "PROVEEDOR"))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("INVALID_ROLE"));
        call(post("/api/users"), token, Map.of("name", "Corta", "username", "corta",
                "email", "corta@elvalle.test", "password", "123", "role", "CAJERO"))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
    }

    @Test
    void adminCannotLockThemselvesOut() throws Exception {
        String token = login("admin");
        call(patch("/api/users/" + admin.getId() + "/status"), token, Map.of("active", false))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("SELF_DEACTIVATION"));
        call(patch("/api/users/" + admin.getId()), token,
                Map.of("name", "Admin", "email", "admin@elvalle.test", "role", "CAJERO"))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("SELF_DEMOTION"));
    }

    @Test
    void backendEnforcesPermissionsForEachRole() throws Exception {
        String caja = login("caja");
        String cocina = login("cocina");
        String barra = login("barra");

        // CAJERO: punto de venta, sin acceso a costos, inventario completo ni usuarios.
        call(get("/api/products"), caja, null).andExpect(status().isOk());
        call(get("/api/inventory/stock"), caja, null).andExpect(status().isOk());
        call(get("/api/ingredients"), caja, null).andExpect(status().isForbidden());
        call(get("/api/users"), caja, null).andExpect(status().isForbidden());
        call(get("/api/orders"), caja, null).andExpect(status().isForbidden());
        call(get("/api/reports/summary"), caja, null).andExpect(status().isForbidden());
        call(get("/api/tickets?area=cocina"), caja, null).andExpect(status().isForbidden());
        call(patch("/api/products/PROD-01/price"), caja, Map.of("price", 1)).andExpect(status().isForbidden());

        // COCINA: solo comandas de cocina.
        call(get("/api/tickets?area=cocina"), cocina, null).andExpect(status().isOk());
        call(get("/api/tickets?area=barra"), cocina, null).andExpect(status().isForbidden());
        call(post("/api/orders"), cocina, Map.of("mode", "mesa", "table", "Mesa 1", "items", Map.of("PROD-01", 1)))
                .andExpect(status().isForbidden());
        call(get("/api/inventory/stock"), cocina, null).andExpect(status().isForbidden());

        // BARRA: solo comandas de bebidas.
        call(get("/api/tickets?area=barra"), barra, null).andExpect(status().isOk());
        call(get("/api/tickets?area=cocina"), barra, null).andExpect(status().isForbidden());
        call(get("/api/analysis/risks"), barra, null).andExpect(status().isForbidden());

        // El cajero registra pedidos; la barra no puede avanzar la comanda de cocina.
        JsonNode receipt = read(call(post("/api/orders"), caja,
                Map.of("mode", "mesa", "table", "Mesa 2", "items", Map.of("PROD-01", 1, "PROD-05", 1)))
                .andExpect(status().isCreated()));
        assertThat(receipt.has("cost")).isFalse();
        String id = receipt.get("id").asText();
        call(post("/api/tickets/" + id + "/cocina/advance"), barra, null).andExpect(status().isForbidden());
        call(post("/api/tickets/" + id + "/barra/advance"), barra, null).andExpect(status().isOk());
        call(post("/api/tickets/" + id + "/cocina/advance"), cocina, null).andExpect(status().isOk());
    }
}
