# EL VALLE · Backend

API REST de EL VALLE · Gestión Inteligente. Java 21 + Spring Boot 3.5 + PostgreSQL.

```
src/main/java/bo/elvalle/
  controller/   Endpoints REST (validación de entrada y permisos por rol)
  service/      Reglas de negocio y transacciones
  repository/   Acceso a datos (Spring Data JPA)
  domain/       Entidades que mapean las tablas y enums de estados
  dto/          Objetos de entrada y salida de la API
  security/     JWT, filtro de usuario activo, CORS, primer administrador
  error/        Formato único de errores
  config/       Propiedades, zona horaria, generación de identificadores
  util/         Cálculo de costos y formato de cifras
src/main/resources/db/
  schema.sql    Esquema PostgreSQL (idempotente y no destructivo)
  seed.sql      Catálogo inicial del paquete oficial (sin usuarios)
```

## Ejecutar

Requisitos: JDK 21 o superior y PostgreSQL 14 o superior. No hace falta instalar Maven: usa `mvnw`.

1. Crear la base de datos (una sola vez):

   ```sql
   CREATE DATABASE silpancheria_el_valle;
   ```

2. Definir las variables de entorno (ver tabla y `.env.example`). En PowerShell:

   ```powershell
   $env:DB_PASSWORD = "<tu contraseña de PostgreSQL>"
   $env:JWT_SECRET = "<32 o más caracteres aleatorios>"
   $env:DB_INIT_MODE = "always"            # crea tablas y catálogo; es seguro repetirlo
   $env:BOOTSTRAP_ADMIN_USERNAME = "admin"
   $env:BOOTSTRAP_ADMIN_EMAIL = "admin@elvalle.bo"
   $env:BOOTSTRAP_ADMIN_PASSWORD = "<contraseña inicial segura>"
   ```

3. Iniciar:

   ```powershell
   .\mvnw.cmd spring-boot:run        # Windows
   ./mvnw spring-boot:run            # macOS / Linux
   ```

   La API queda en `http://localhost:8080`. Comprobación: `GET /api/health`.

4. Después del primer inicio, quitar `BOOTSTRAP_ADMIN_PASSWORD` del entorno. El resto de los
   usuarios se crean desde el frontend (módulo Usuarios).

Pruebas automáticas (no necesitan PostgreSQL; usan H2 en modo PostgreSQL con los mismos scripts):

```powershell
.\mvnw.cmd test
```

## Variables de entorno

Ningún secreto está en el repositorio. Puedes copiar `.env.example` a `backend/.env` (ignorado por Git) o definir las variables en la terminal o en el IDE (las variables de entorno tienen prioridad).

| Variable | Por defecto | Uso |
| --- | --- | --- |
| `DB_URL` | `jdbc:postgresql://localhost:5432/silpancheria_el_valle` | Conexión JDBC |
| `DB_USERNAME` | `postgres` | Usuario de PostgreSQL |
| `DB_PASSWORD` | (vacío) | **Secreto.** Contraseña de PostgreSQL |
| `DB_INIT_MODE` | `never` | `always` ejecuta `schema.sql` y `seed.sql` al iniciar |
| `JWT_SECRET` | (aleatorio) | **Secreto.** Mínimo 32 caracteres. Sin él, las sesiones se pierden al reiniciar |
| `JWT_TTL_MINUTES` | `480` | Duración de la sesión (8 h) |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:8443,http://localhost:5173` | Orígenes del frontend |
| `SERVER_PORT` | `8080` | Puerto HTTP |
| `BOOTSTRAP_ADMIN_USERNAME` / `_EMAIL` / `_NAME` | — | Datos del primer administrador |
| `BOOTSTRAP_ADMIN_PASSWORD` | — | **Secreto.** Solo para el primer inicio |

## Primer administrador

No hay credenciales en el código ni registro público. Al iniciar, `AdminBootstrap`:

- si **ya existe** un ADMIN activo, no hace nada (ignora las variables);
- si **no existe** y están las variables `BOOTSTRAP_ADMIN_*`, crea ese usuario con la contraseña
  cifrada (bcrypt);
- si no existe y faltan las variables, registra un aviso en el log y no crea nada.

## Autenticación y permisos

- `POST /api/auth/login` devuelve un token JWT firmado (HS256) que el frontend envía en
  `Authorization: Bearer <token>`. Sin cookies y sin sesiones en el servidor.
- En **cada** solicitud se consulta el usuario en la base: si fue desactivado o cambió de cargo,
  el cambio aplica de inmediato aunque el token no haya vencido.
- Contraseñas con bcrypt (costo 12). Ninguna respuesta incluye `password_hash`.
- Tras 5 intentos fallidos por usuario e IP, el login se bloquea 5 minutos.
- Permisos en dos capas: reglas por URL en `SecurityConfig` y `@PreAuthorize` en cada operación.
  Además, las comandas validan el área: COCINA solo opera Cocina y BARRA solo Barra.
- Errores con código estable: `INVALID_CREDENTIALS`, `USER_INACTIVE`, `SESSION_EXPIRED`,
  `INVALID_SESSION`, `UNAUTHENTICATED`, `FORBIDDEN`, `TOO_MANY_ATTEMPTS`, `VALIDATION_ERROR`, etc.

## Endpoints

| Método y ruta | Roles | Descripción |
| --- | --- | --- |
| `POST /api/auth/login` | público | Inicia sesión |
| `GET /api/auth/me` | autenticado | Usuario actual |
| `GET /api/health` | público | Estado del servicio |
| `GET /api/users` | ADMIN | Lista de usuarios |
| `POST /api/users` | ADMIN | Crea usuario (nombre, username, email, contraseña inicial, cargo) |
| `PATCH /api/users/{id}` | ADMIN | Edita nombre, email y cargo |
| `PATCH /api/users/{id}/status` | ADMIN | Activa o desactiva |
| `PUT /api/users/{id}/password` | ADMIN | Restablece la contraseña |
| `GET /api/products` | todos | Productos con receta, costo y margen |
| `PATCH /api/products/{id}/price` | ADMIN | Cambia el precio de venta (queda en historial) |
| `GET /api/products/price-history` | ADMIN | Historial de precios de venta |
| `GET /api/ingredients` | ADMIN | Insumos con costos |
| `PATCH /api/ingredients/{id}/purchase-cost` | ADMIN | Nuevo precio de compra → `precios_historicos`; recalcula costos y márgenes, **nunca** el precio de venta |
| `GET /api/ingredients/purchase-history` | ADMIN | Precios históricos de compra |
| `GET /api/inventory/stock` | ADMIN, CAJERO | Existencias sin costos (para el punto de venta) |
| `GET /api/inventory/movements` | ADMIN | Movimientos manuales (`?includeSales=true` incluye ventas) |
| `POST /api/inventory/movements` | ADMIN | Entrada, ajuste de salida o merma (la merma también se guarda en `mermas`) |
| `GET /api/inventory/waste` | ADMIN | Mermas |
| `GET /api/alerts` | ADMIN | Alertas de stock activas |
| `GET /api/suppliers` · `POST` · `PATCH /{id}` | ADMIN | Proveedores (se desactivan, no se eliminan) |
| `POST /api/orders` | ADMIN, CAJERO | Registra un pedido (transaccional) |
| `GET /api/orders?date=AAAA-MM-DD` | ADMIN | Pedidos de una jornada (hoy por defecto) |
| `GET /api/orders/{id}` | ADMIN | Detalle de un pedido |
| `GET /api/tickets?area=cocina\|barra` | ADMIN, COCINA, BARRA | Comandas activas y completadas hoy |
| `POST /api/tickets/{pedido}/{area}/advance` | ADMIN, COCINA, BARRA | Avanza la comanda; `409 TICKET_COMPLETED` si ya está lista |
| `GET /api/reports/summary?date=` | ADMIN | Ventas, costos, resultado, ventas por producto y consumo |
| `GET /api/analysis/risks` | ADMIN | Indicadores de riesgo explicables (módulo IA) |
| `PUT /api/analysis/risks/{clave}/review` | ADMIN | Estado de revisión de un indicador |

## Reglas de negocio

- **Registro de pedido** (`OrderService.create`, una transacción): bloquea las filas de los
  insumos (`SELECT … FOR UPDATE`), valida stock, guarda `pedidos`, `detalle_pedido` y
  `comandas`, descuenta inventario, registra los movimientos `VENTA` y actualiza `alertas_stock`.
  Si algo falla, no se guarda nada.
- **Consumo:** cantidad de receta × unidades. Se descuenta **un envase por cada plato para
  llevar**; las bebidas y los pedidos en mesa no usan envase.
- **Importes congelados:** cada línea guarda precio y costo al registrar, así que los reportes no
  cambian cuando después cambian precios o costos.
- **Comandas:** `PENDIENTE → EN_PREPARACION → LISTO`. LISTO es final. `pedidos.estado` se deriva
  de sus comandas.
- **Costos y márgenes:** cálculo determinista (`CostCalculator`). Un cambio de costo de compra
  nunca modifica `precio_venta`.
- **Alertas:** `stock_actual < stock_minimo` abre una alerta ACTIVA (una por insumo); volver al
  mínimo la marca RESUELTA.

## Módulo IA: indicadores de riesgo

`RiskAnalysisService` aplica **reglas deterministas** sobre los datos registrados; no usa un
modelo de IA ni inventa resultados. Cada indicador devuelve los datos que lo justifican, la
regla, las tablas consultadas y su estado de revisión.

| Categoría | Regla |
| --- | --- |
| Agotamiento | Stock frente al mínimo y cobertura en días (stock ÷ consumo diario promedio de los últimos 7 días con ventas) |
| Precio de compra | Último cambio de cada insumo en 30 días con variación ≥ 5 %, con el efecto en costo y margen de cada receta |
| Anomalía de inventario | Stock registrado ≠ stock inicial + movimientos; o mermas y ajustes ≥ 10 % de las salidas en 7 días |
| Demanda | Unidades preparables con el stock actual frente al promedio diario vendido |

El chatbot (desarrollado por otro integrante) se integra en el frontend, en
`frontend/src/features/analysis/AssistantSlot.tsx`.

## Cambios de base de datos

`Database/Silpancheria_DDL.sql` (esquema original) **no se modificó**. Usa sintaxis MySQL
(`AUTO_INCREMENT`, `ENUM`, `DATETIME`, `CREATE DATABASE IF NOT EXISTS`, `USE`), que PostgreSQL no
acepta. `src/main/resources/db/schema.sql` contiene:

**Parte 1 · adaptación a PostgreSQL, con las mismas tablas y columnas:**

- `AUTO_INCREMENT` → `GENERATED BY DEFAULT AS IDENTITY`.
- `ENUM(...)` → `VARCHAR` + `CHECK` con los mismos valores.
- `DATETIME` → `TIMESTAMP`.
- `Insumo`, `Insumo_Id`, `Mermas`, `Merma_Id` y `NIT_cliente` quedan en minúsculas, porque
  PostgreSQL convierte así los nombres sin comillas.
- `nit_cliente`: `INT` → `BIGINT`, porque un NIT o CI puede superar el máximo de `INT`.

**Parte 2 · extensiones aditivas.** Solo agregan; no eliminan ni alteran datos existentes:

| # | Cambio | Motivo |
| --- | --- | --- |
| E1 | Índices únicos en `usuarios.username` y `usuarios.email` | Requisito de autenticación |
| E2 | `insumo.stock_actual`, `insumo.costo_unitario_actual` | `stock_inicial` y `costo_inicial_unitario` se conservan como referencia; estas columnas cambian con la operación |
| E3 | `precios_historicos.precio_anterior`, `registrado_en` | Mostrar «antes → después» y ordenar cambios del mismo día (`fecha` es DATE) |
| E4 | `pedidos.mesa`, `costo_total`, `usuario_id` | Mesa del pedido, costo congelado y quién lo registró |
| E5 | `detalle_pedido.costo_unitario` | Costo de receta congelado por línea |
| E6 | Tabla `comandas (pedido_id, area, estado, actualizado_en)` | Un pedido con platos y bebidas tiene dos estados independientes (Cocina y Barra) |
| E7 | Tabla `movimientos_inventario` | Trazabilidad de cada cambio de stock (venta, entrada, ajuste, merma) |
| E8 | Tabla `precios_venta_historicos` | `precios_historicos` es de compra; los cambios de precio de venta también se auditan |
| E9 | Tabla `revisiones_riesgo` | Estado de revisión de los indicadores del módulo IA |
| E10 | Secuencias `seq_pedido` (desde 101), `seq_merma`, `seq_precio_historico` | Identificadores `VARCHAR` del esquema sin colisiones |

**Impacto:** el script es idempotente (`IF NOT EXISTS`, `ON CONFLICT DO NOTHING`) y no contiene
`DROP`, `DELETE` ni `TRUNCATE`. En una base que ya tenga las tablas originales, solo agrega
columnas e inicializa `stock_actual` y `costo_unitario_actual` con los valores iniciales cuando
están vacíos. Las claves foráneas del DDL original con `ON DELETE CASCADE` se mantienen; por eso
el backend nunca elimina proveedores, insumos ni productos.

`usuarios.rol` acepta `PROVEEDOR` (está en el DDL), pero ese rol no tiene acceso a la aplicación
y no se puede asignar desde la API.
