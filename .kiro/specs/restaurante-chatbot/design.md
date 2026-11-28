# Design Document: restaurante-chatbot

## Overview

The `restaurante-chatbot` module is a weekday-based demand prediction and stock management service for Silpanchería. It queries historical completed orders filtered strictly by the same day-of-week as the target date, runs all numeric projections in Python, crosses those projections against current inventory derived from the database, and delegates only the narrative summary to a local LLM (Ollama/vLLM). The service exposes a FastAPI REST API validated with Pydantic and degrades gracefully when the LLM is unavailable.

The system is intentionally split into three computation layers: (1) data retrieval from MySQL, (2) statistical forecasting and stock arithmetic in Python, and (3) LLM-driven natural-language commentary. This separation guarantees that numeric correctness never depends on the LLM and that the service remains fully functional without it.

All backend code lives exclusively under `restaurante-chatbot/` inside the workspace root. The module is self-contained: it owns its own database connection pool, service classes, Pydantic schemas, and routers.

---

## Architecture

```mermaid
graph TD
    Client["REST Client\n(browser / frontend / cURL)"]
    API["FastAPI Application\nmain.py"]
    Router["ForecastRouter\nrouters/forecast.py"]
    ForecastSvc["DemandForecastService\nservices/demand_forecast.py"]
    StockSvc["StockAdvisorService\nservices/stock_advisor.py"]
    LLMSvc["LLMSummaryService\nservices/llm_summary.py"]
    DB["MySQL\nsilpancheria_el_valle"]
    DBLayer["MySQL Async Layer\ndb/mysql.py"]
    LLM["Local LLM\nOllama / vLLM"]
    Config["Config\ncore/config.py"]

    Client -->|POST /forecast| API
    API --> Router
    Router --> ForecastSvc
    ForecastSvc --> DBLayer
    DBLayer --> DB
    ForecastSvc --> StockSvc
    StockSvc --> DBLayer
    Router --> LLMSvc
    LLMSvc -->|HTTP POST /api/generate| LLM
    LLMSvc -.->|fallback if unavailable| Router
    Config -.->|env vars| DBLayer
    Config -.->|env vars| LLMSvc
```

---

## Sequence Diagrams

### Happy Path — LLM Available

```mermaid
sequenceDiagram
    participant C as Client
    participant R as ForecastRouter
    participant F as DemandForecastService
    participant S as StockAdvisorService
    participant L as LLMSummaryService
    participant DB as MySQL
    participant LLM as Ollama/vLLM

    C->>R: POST /forecast {target_date}
    R->>F: run_forecast(target_date)
    F->>DB: SELECT same-weekday ENTREGADO orders
    DB-->>F: rows (pedido_id, fecha_hora, producto_id, cantidad)
    F->>F: compute predicted_qty per product\n(regression | WMA | median)
    F-->>R: items_forecast[]
    R->>S: compute_stock(items_forecast)
    S->>DB: SELECT current Insumo stock,\nrecetas quantities, Mermas
    DB-->>S: insumo rows
    S->>S: derive current_stock,\nproject need, detect deficit
    S-->>R: stock_recommendations[]
    R->>L: summarize(items_forecast, stock_recommendations)
    L->>LLM: POST /api/generate {compact JSON}
    LLM-->>L: executive_summary string
    L-->>R: executive_summary
    R-->>C: ForecastResponse JSON
```

### Fallback Path — LLM Unavailable

```mermaid
sequenceDiagram
    participant C as Client
    participant R as ForecastRouter
    participant L as LLMSummaryService

    C->>R: POST /forecast {target_date}
    Note over R: numeric steps identical to happy path
    R->>L: summarize(...)
    L->>L: HTTP call times out / connection refused
    L-->>R: fallback_summary (plain-text, no LLM)
    R-->>C: ForecastResponse JSON\n(executive_summary = fallback text)
```

---

## Components and Interfaces

### Component 1: ForecastRouter (`routers/forecast.py`)

**Purpose**: Receives HTTP requests, orchestrates service calls, and returns the validated response.

**Interface**:
```python
POST /forecast
  Request body: ForecastRequest
  Response:     ForecastResponse
  HTTP 422:     Pydantic validation error
  HTTP 500:     Unhandled internal error (numeric pipeline failure)
```

**Responsibilities**:
- Parse and validate `ForecastRequest` via Pydantic.
- Resolve `target_date` from either an ISO date string or a weekday name.
- Call `DemandForecastService.run_forecast()`.
- Call `StockAdvisorService.compute_stock()`.
- Call `LLMSummaryService.summarize()` and absorb LLM failures transparently.
- Assemble and return `ForecastResponse`.

---

### Component 2: DemandForecastService (`services/demand_forecast.py`)

**Purpose**: Fetches same-weekday historical data and returns per-product predicted quantities.

**Interface**:
```python
class DemandForecastService:
    async def run_forecast(
        self,
        target_date: date,
        db: AsyncConnection,
    ) -> tuple[list[ItemForecast], int]:
        """
        Returns (items_forecast, history_samples_count).
        history_samples_count = number of distinct same-weekday sessions found.
        """
```

**Responsibilities**:
- Query `pedidos` + `detalle_pedido` + `productos` for `estado = 'ENTREGADO'` and `DAYOFWEEK(fecha_hora) = target_weekday`.
- Pivot result into a time-series DataFrame indexed by session date, columns = product_id.
- If `n_sessions >= 4`: fit `LinearRegression` or `SimpleExpSmoothing`; predict next value.
- If `n_sessions < 4`: use weighted moving average (recent sessions weighted higher) or median.
- Attach `confidence_note` to each item indicating which method was used.

---

### Component 3: StockAdvisorService (`services/stock_advisor.py`)

**Purpose**: Derives current stock from first principles and detects ingredient shortfalls.

**Interface**:
```python
class StockAdvisorService:
    async def compute_stock(
        self,
        items_forecast: list[ItemForecast],
        db: AsyncConnection,
    ) -> list[StockRecommendation]:
        """
        Returns one StockRecommendation per ingredient that is referenced
        by at least one forecasted product's recipe.
        """
```

**Responsibilities**:
- Query `Insumo` for `stock_inicial` of all relevant ingredients.
- Subtract consumed quantities: sum over all `ENTREGADO` `detalle_pedido` rows × `recetas.cantidad` per ingredient.
- Subtract `Mermas.cantidad_perdida` per ingredient.
- Multiply forecasted product quantities by `recetas.cantidad` to get `projected_need`.
- Compute `suggested_order_qty = max(0, projected_need - current_stock)`.
- Assign status: `"deficit"` if `current_stock < projected_need`, `"low_stock"` if `current_stock < insumo.stock_minimo`, else `"ok"`.

---

### Component 4: LLMSummaryService (`services/llm_summary.py`)

**Purpose**: Sends pre-calculated results to a local LLM and returns a natural-language executive summary. Never performs arithmetic.

**Interface**:
```python
class LLMSummaryService:
    async def summarize(
        self,
        forecast_payload: dict,
    ) -> str:
        """
        Returns executive_summary string.
        Returns fallback plain-text string if LLM is unreachable.
        """
```

**Responsibilities**:
- Serialize `items_forecast` and `stock_recommendations` to a compact JSON string.
- POST to `{LLM_BASE_URL}/api/generate` with a strict prompt instructing the LLM not to recalculate.
- Apply `httpx` timeout (`LLM_TIMEOUT_SECONDS`, default 10 s).
- On `ConnectError`, `TimeoutException`, or non-2xx response: return a deterministic fallback summary built from the numeric data alone.

---

### Component 5: MySQL Async Layer (`db/mysql.py`)

**Purpose**: Manages an `aiomysql` connection pool; provides a dependency-injected `AsyncConnection`.

**Interface**:
```python
async def get_db() -> AsyncGenerator[aiomysql.Connection, None]:
    """FastAPI dependency. Yields a connection from the pool."""

async def init_pool(app: FastAPI) -> None:
    """Called at startup. Creates the global pool."""

async def close_pool(app: FastAPI) -> None:
    """Called at shutdown. Closes the global pool."""
```

---

### Component 6: Config (`core/config.py`)

**Purpose**: Centralises all environment-variable configuration via `pydantic-settings`.

**Interface**:
```python
class Settings(BaseSettings):
    DB_HOST: str
    DB_PORT: int = 3306
    DB_USER: str
    DB_PASSWORD: str
    DB_NAME: str = "silpancheria_el_valle"
    LLM_BASE_URL: str = "http://localhost:11434"
    LLM_MODEL: str = "llama3"
    LLM_TIMEOUT_SECONDS: float = 10.0

settings = Settings()
```

---

## Data Models

### Pydantic Schemas (`schemas/forecast.py`)

```python
from pydantic import BaseModel, field_validator
from datetime import date
from typing import Literal

# --- Request ---

class ForecastRequest(BaseModel):
    target_date: date | None = None
    weekday: Literal[
        "monday", "tuesday", "wednesday",
        "thursday", "friday", "saturday", "sunday"
    ] | None = None

    @field_validator("target_date", "weekday", mode="before")
    @classmethod
    def at_least_one_required(cls, v, info):
        # Cross-field validation enforced at model level (see __model_validator__)
        return v

    # model_validator: exactly one of target_date / weekday must be provided


# --- Response atoms ---

class ItemForecast(BaseModel):
    item_id: str
    name: str
    predicted_qty: float
    confidence_note: str   # e.g. "linear_regression(n=7)" or "median_fallback(n=2)"

class StockRecommendation(BaseModel):
    ingredient_name: str
    current_stock: float
    projected_need: float
    suggested_order_qty: float
    status: Literal["deficit", "low_stock", "ok"]

# --- Top-level response ---

class ForecastResponse(BaseModel):
    target_date: date
    target_weekday: str
    history_samples_count: int
    items_forecast: list[ItemForecast]
    stock_recommendations: list[StockRecommendation]
    executive_summary: str
```

### SQL Derived Current Stock Formula

```
current_stock(insumo_id) =
    Insumo.stock_inicial
    - SUM(detalle_pedido.cantidad × recetas.cantidad
          WHERE pedidos.estado = 'ENTREGADO'
            AND recetas.insumo_id = insumo_id)
    - SUM(Mermas.cantidad_perdida
          WHERE Mermas.insumo_id = insumo_id)
```

---

## Algorithmic Pseudocode

### Algorithm 1: Weekday-Filtered Historical Query

```pascal
ALGORITHM fetch_same_weekday_sessions(target_date, conn)
INPUT:  target_date: date, conn: AsyncConnection
OUTPUT: DataFrame with columns [session_date, product_id, product_name, total_qty]

BEGIN
  target_dow ← DAYOFWEEK(target_date)   -- MySQL: 1=Sunday … 7=Saturday

  SQL ←
    SELECT DATE(p.fecha_hora)   AS session_date,
           dp.producto_id,
           pr.nombre             AS product_name,
           SUM(dp.cantidad)      AS total_qty
    FROM   pedidos p
    JOIN   detalle_pedido dp ON dp.pedido_id  = p.pedido_id
    JOIN   productos      pr ON pr.producto_id = dp.producto_id
    WHERE  p.estado = 'ENTREGADO'
      AND  DAYOFWEEK(p.fecha_hora) = target_dow
    GROUP  BY session_date, dp.producto_id, pr.nombre
    ORDER  BY session_date ASC

  rows ← AWAIT conn.execute(SQL)
  RETURN DataFrame(rows)
END
```

**Preconditions**:
- `target_date` is a valid calendar date.
- `conn` is an open, authenticated MySQL connection.
- Table `pedidos` contains rows; query may legitimately return zero rows.

**Postconditions**:
- Returned DataFrame contains only rows from completed (`ENTREGADO`) orders.
- All rows share the same `DAYOFWEEK` as `target_date`.
- `total_qty >= 1` for every row (GROUP BY eliminates zero-qty artefacts).

---

### Algorithm 2: Demand Prediction Per Product

```pascal
ALGORITHM predict_demand(product_series, n_sessions)
INPUT:  product_series: Series[float]  -- ordered quantities per session
        n_sessions: int                -- len(product_series)
OUTPUT: (predicted_qty: float, confidence_note: str)

BEGIN
  IF n_sessions >= 4 THEN
    -- Attempt exponential smoothing (handles trend + level)
    model ← SimpleExpSmoothing(product_series, initialization_method='estimated')
    fit   ← model.fit(optimized=true)
    pred  ← fit.forecast(1)[0]
    note  ← "exp_smoothing(n=" + n_sessions + ")"
  ELSE IF n_sessions >= 2 THEN
    -- Weighted moving average: most recent session gets highest weight
    weights ← [1, 2, …, n_sessions]   -- linear ramp
    pred    ← WEIGHTED_MEAN(product_series, weights)
    note    ← "wma_fallback(n=" + n_sessions + ")"
  ELSE IF n_sessions = 1 THEN
    pred ← product_series[0]
    note ← "single_sample_fallback(n=1)"
  ELSE
    pred ← 0.0
    note ← "no_history(n=0)"
  END IF

  pred ← MAX(0.0, ROUND(pred, 2))
  RETURN (pred, note)
END
```

**Preconditions**:
- `product_series` values are non-negative integers.
- `n_sessions = len(product_series)`.

**Postconditions**:
- `predicted_qty >= 0`.
- `confidence_note` is a non-empty string containing the method name and sample count.

**Loop Invariants** (weight construction loop):
- After iteration `i`: `weights[0..i]` equals `[1, 2, …, i+1]`, all positive integers.

---

### Algorithm 3: Stock Projection and Shortfall Detection

```pascal
ALGORITHM compute_stock_recommendations(items_forecast, conn)
INPUT:  items_forecast: list[ItemForecast]
        conn: AsyncConnection
OUTPUT: list[StockRecommendation]

BEGIN
  product_ids ← {item.item_id FOR item IN items_forecast}

  -- 1. Fetch recipes for forecasted products
  recipes ← AWAIT fetch_recipes(product_ids, conn)
  -- recipes: map (product_id, insumo_id) → recipe_qty

  insumo_ids ← {r.insumo_id FOR r IN recipes}

  -- 2. Fetch insumo master data
  insumos ← AWAIT fetch_insumos(insumo_ids, conn)
  -- insumos: map insumo_id → {nombre, stock_inicial, stock_minimo, unidad}

  -- 3. Compute total consumed from all ENTREGADO orders
  consumed ← AWAIT fetch_total_consumed(insumo_ids, conn)
  -- consumed: map insumo_id → total_consumed_qty

  -- 4. Fetch total mermas
  mermas ← AWAIT fetch_total_mermas(insumo_ids, conn)
  -- mermas: map insumo_id → total_merma_qty

  -- 5. Derive current stock
  FOR EACH insumo_id IN insumo_ids DO
    current_stock[insumo_id] ←
      insumos[insumo_id].stock_inicial
      - GET(consumed, insumo_id, 0)
      - GET(mermas,   insumo_id, 0)
  END FOR

  -- 6. Project need from forecast
  projected_need ← DEFAULT_DICT(0.0)
  FOR EACH item IN items_forecast DO
    FOR EACH (item.item_id, insumo_id) IN recipes DO
      projected_need[insumo_id] ←
        projected_need[insumo_id] + item.predicted_qty × recipes[(item.item_id, insumo_id)]
    END FOR
  END FOR

  -- 7. Classify and build recommendations
  recommendations ← []
  FOR EACH insumo_id IN insumo_ids DO
    cs   ← current_stock[insumo_id]
    pn   ← projected_need[insumo_id]
    smin ← insumos[insumo_id].stock_minimo
    soq  ← MAX(0.0, pn - cs)

    IF cs < pn THEN
      status ← "deficit"
    ELSE IF cs < smin THEN
      status ← "low_stock"
    ELSE
      status ← "ok"
    END IF

    recommendations.APPEND(StockRecommendation(
      ingredient_name  = insumos[insumo_id].nombre,
      current_stock    = ROUND(cs, 2),
      projected_need   = ROUND(pn, 2),
      suggested_order_qty = ROUND(soq, 2),
      status           = status
    ))
  END FOR

  RETURN recommendations
END
```

**Preconditions**:
- `items_forecast` is non-empty; every `item_id` exists in `productos`.
- `recipes` table contains at least one row per product in `items_forecast`.
- `Insumo.stock_inicial >= 0`.

**Postconditions**:
- One `StockRecommendation` returned per distinct ingredient used in the forecast.
- `suggested_order_qty = 0` whenever `current_stock >= projected_need`.
- `status` ∈ `{"deficit", "low_stock", "ok"}`.

**Loop Invariants** (step 6 inner loop):
- `projected_need[insumo_id]` accumulates correctly: at the end of iteration `k`, it equals the sum of contributions from the first `k` recipe rows for that ingredient.

---

### Algorithm 4: LLM Summary with Fallback

```pascal
ALGORITHM summarize_with_llm(payload, llm_client)
INPUT:  payload: dict  -- {items_forecast, stock_recommendations, target_date, target_weekday}
        llm_client: AsyncHttpClient
OUTPUT: summary: str

BEGIN
  compact_json ← JSON_ENCODE(payload)

  prompt ← "You are a restaurant operations assistant. "
          + "The following JSON contains pre-calculated demand forecast and stock "
          + "analysis. DO NOT recalculate anything. Write a concise executive summary "
          + "(3-5 sentences) in Spanish covering: overall demand outlook, top deficit "
          + "ingredients, and procurement priority. JSON: " + compact_json

  TRY
    response ← AWAIT llm_client.POST(
      url     = LLM_BASE_URL + "/api/generate",
      json    = {model: LLM_MODEL, prompt: prompt, stream: false},
      timeout = LLM_TIMEOUT_SECONDS
    )
    IF response.status_code = 200 THEN
      RETURN response.json()["response"].trim()
    ELSE
      RAISE LLMError("non-2xx: " + response.status_code)
    END IF

  CATCH (ConnectError | TimeoutException | LLMError) AS e
    RETURN build_fallback_summary(payload)
  END TRY
END

ALGORITHM build_fallback_summary(payload)
INPUT:  payload: dict
OUTPUT: summary: str

BEGIN
  deficits ← [r.ingredient_name FOR r IN payload.stock_recommendations
               WHERE r.status = "deficit"]

  IF len(deficits) = 0 THEN
    deficit_text ← "Sin déficits proyectados."
  ELSE
    deficit_text ← "Déficits en: " + JOIN(deficits, ", ") + "."
  END IF

  RETURN "Resumen automático (LLM no disponible). "
       + "Fecha objetivo: " + payload.target_date + " (" + payload.target_weekday + "). "
       + "Productos proyectados: " + len(payload.items_forecast) + ". "
       + deficit_text
       + " Revisar recomendaciones de stock para acciones de compra."
END
```

**Preconditions**:
- `payload` is fully populated with valid numeric data.
- `llm_client` is an `httpx.AsyncClient` instance.

**Postconditions**:
- Always returns a non-empty string regardless of LLM availability.
- The fallback summary never contains numbers derived from LLM computation.

---

## Key Functions with Formal Specifications

### `DemandForecastService.run_forecast()`

```python
async def run_forecast(
    self,
    target_date: date,
    db: aiomysql.Connection,
) -> tuple[list[ItemForecast], int]:
```

**Preconditions**:
- `target_date` is a valid `datetime.date` instance.
- `db` is an open connection to `silpancheria_el_valle`.

**Postconditions**:
- `len(result[0]) == number of distinct products that appeared in same-weekday ENTREGADO orders`.
- `result[1] == number of distinct session dates matching the weekday`.
- Every `ItemForecast.predicted_qty >= 0`.
- Every `ItemForecast.confidence_note` is non-empty and encodes the method used.

**Loop Invariants** (over product columns in DataFrame):
- After processing product `k`: the first `k` entries of `items_forecast` are fully populated with valid `predicted_qty` and `confidence_note`.

---

### `StockAdvisorService.compute_stock()`

```python
async def compute_stock(
    self,
    items_forecast: list[ItemForecast],
    db: aiomysql.Connection,
) -> list[StockRecommendation]:
```

**Preconditions**:
- `items_forecast` is non-empty.
- All `item_id` values exist in `productos`.

**Postconditions**:
- Result covers every ingredient referenced by any recipe of a forecasted product.
- `∀ r ∈ result: r.suggested_order_qty >= 0`.
- `∀ r ∈ result: r.status ∈ {"deficit", "low_stock", "ok"}`.
- `r.status == "deficit"` iff `r.current_stock < r.projected_need`.

---

### `LLMSummaryService.summarize()`

```python
async def summarize(
    self,
    forecast_payload: dict,
) -> str:
```

**Preconditions**:
- `forecast_payload` contains keys: `target_date`, `target_weekday`, `items_forecast`, `stock_recommendations`.

**Postconditions**:
- Always returns a non-empty `str`.
- Does not raise exceptions (all LLM failures are caught internally).
- If LLM unavailable: returned string contains the word "automático" (from fallback template).

---

## Example Usage

### Request: by target date

```python
POST /forecast
Content-Type: application/json

{
  "target_date": "2025-07-21"
}
```

### Request: by weekday name

```python
POST /forecast
Content-Type: application/json

{
  "weekday": "monday"
}
```

### Response (happy path, LLM available)

```json
{
  "target_date": "2025-07-21",
  "target_weekday": "monday",
  "history_samples_count": 7,
  "items_forecast": [
    {
      "item_id": "PROD-001",
      "name": "Silpancho clásico",
      "predicted_qty": 18.0,
      "confidence_note": "exp_smoothing(n=7)"
    },
    {
      "item_id": "PROD-012",
      "name": "Refresco de mocochinchi",
      "predicted_qty": 3.5,
      "confidence_note": "wma_fallback(n=3)"
    }
  ],
  "stock_recommendations": [
    {
      "ingredient_name": "Arroz",
      "current_stock": 3200.0,
      "projected_need": 4320.0,
      "suggested_order_qty": 1120.0,
      "status": "deficit"
    },
    {
      "ingredient_name": "Aceite",
      "current_stock": 950.0,
      "projected_need": 720.0,
      "suggested_order_qty": 0.0,
      "status": "ok"
    }
  ],
  "executive_summary": "Para el lunes 21 de julio se proyecta una demanda moderada con 18 silpanchos y 3-4 bebidas. El ingrediente crítico es el arroz, con un déficit de 1.12 kg respecto al stock actual. Se recomienda priorizar la compra de arroz antes del turno de cocina. El aceite y otros insumos cubren la demanda proyectada sin necesidad de reabastecimiento inmediato."
}
```

### Response (fallback path, LLM unavailable)

```json
{
  "executive_summary": "Resumen automático (LLM no disponible). Fecha objetivo: 2025-07-21 (monday). Productos proyectados: 2. Déficits en: Arroz. Revisar recomendaciones de stock para acciones de compra."
}
```

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

---

### Property 1: Demand prediction always returns non-negative predicted_qty

*For any* quantity series of any length (including empty), the `predict_demand` function SHALL return a `predicted_qty` that is greater than or equal to zero.

**Validates: Requirements 1.1, 2.1, 2.2, 2.3, 2.6**

```python
@given(
    series=st.lists(st.floats(min_value=0, max_value=1e6), min_size=0, max_size=20),
)
def test_predicted_qty_non_negative(series):
    qty, note = predict_demand(series, len(series))
    assert qty >= 0.0
    assert round(qty, 2) == qty  # two decimal places
```

**Invariant**: `∀ series: predicted_qty = predict_demand(series).predicted_qty ⟹ predicted_qty ≥ 0`

---

### Property 2: Stock status classification is a complete and exclusive partition

*For any* combination of `current_stock`, `projected_need`, and `stock_minimo`, exactly one of the three status values (`"deficit"`, `"low_stock"`, `"ok"`) is assigned, and the assignment matches the arithmetic conditions exactly: `"deficit"` iff `current_stock < projected_need`; `"low_stock"` iff `current_stock >= projected_need AND current_stock < stock_minimo`; `"ok"` otherwise.

**Validates: Requirements 3.1, 3.4, 3.5, 3.6**

```python
@given(
    current_stock=st.floats(min_value=0, max_value=1e6),
    projected_need=st.floats(min_value=0, max_value=1e6),
    stock_minimo=st.floats(min_value=0, max_value=1e6),
)
def test_status_classification_partition(current_stock, projected_need, stock_minimo):
    rec = classify_stock_status(current_stock, projected_need, stock_minimo)
    if current_stock < projected_need:
        assert rec.status == "deficit"
    elif current_stock < stock_minimo:
        assert rec.status == "low_stock"
    else:
        assert rec.status == "ok"
    # exactly one status is assigned
    assert rec.status in {"deficit", "low_stock", "ok"}
```

**Invariant**: `∀ cs, pn, smin: status = "deficit" ⟺ cs < pn; status = "low_stock" ⟺ cs ≥ pn ∧ cs < smin; status = "ok" ⟺ cs ≥ pn ∧ cs ≥ smin`

---

### Property 3: suggested_order_qty equals max(0, projected_need − current_stock) exactly

*For any* `current_stock` and `projected_need`, `suggested_order_qty` equals `max(0, projected_need − current_stock)` with no rounding error beyond floating-point tolerance.

**Validates: Requirements 3.1, 3.3**

```python
@given(
    current_stock=st.floats(min_value=0, max_value=1e6),
    projected_need=st.floats(min_value=0, max_value=1e6),
)
def test_suggested_order_qty_formula(current_stock, projected_need):
    rec = classify_stock_status(current_stock, projected_need, stock_minimo=0)
    expected = max(0.0, projected_need - current_stock)
    assert abs(rec.suggested_order_qty - expected) < 1e-9
```

**Invariant**: `∀ current_stock, projected_need: suggested_order_qty = max(0, projected_need − current_stock)`

---

### Property 4: LLMSummaryService.summarize() always returns a non-empty string

*For any* forecast payload and any LLM availability state (available, unreachable, timeout, non-2xx status), `LLMSummaryService.summarize()` SHALL return a non-empty string without raising an exception.

**Validates: Requirements 6.1, 6.2, 6.3**

```python
@given(
    llm_available=st.booleans(),
    status_code=st.integers(min_value=200, max_value=599),
)
async def test_summarize_always_returns_nonempty(llm_available, status_code, mock_payload):
    service = LLMSummaryService(mock_llm_client(available=llm_available, status=status_code))
    result = await service.summarize(mock_payload)
    assert isinstance(result, str)
    assert len(result) > 0
```

**Invariant**: `∀ payload, ∀ LLM_state: len(summarize(payload)) > 0`

---

### Property 5: history_samples_count equals the number of distinct same-weekday session dates

*For any* set of mock order rows filtered to a given weekday, the `history_samples_count` returned by `run_forecast` equals the cardinality of the set of distinct session dates in those rows.

**Validates: Requirements 1.1, 1.4**

```python
@given(
    session_dates=st.lists(
        st.dates(min_value=date(2020, 1, 1), max_value=date(2025, 12, 31)),
        min_size=0, max_size=30,
    ).map(lambda ds: [d for d in ds if d.weekday() == 0])  # Monday example
)
def test_history_samples_count_equals_distinct_dates(session_dates):
    rows = build_mock_rows(session_dates, weekday=0)
    _, count = run_forecast_from_rows(rows, target_weekday=0)
    assert count == len(set(session_dates))
```

**Invariant**: `history_samples_count = |{session_date : session_date ∈ ENTREGADO orders ∧ DAYOFWEEK(session_date) = target_weekday}|`

---

### Property 6: Fallback method used iff history_samples_count < 4

*For any* quantity series, the `confidence_note` returned by `predict_demand` contains a fallback keyword (`"fallback"`, `"single_sample"`, or `"no_history"`) if and only if the series length is less than 4.

**Validates: Requirements 2.1, 2.2, 2.3, 2.4, 2.5**

```python
@given(
    series=st.lists(st.floats(min_value=0, max_value=1e6), min_size=0, max_size=20),
)
def test_fallback_method_iff_fewer_than_4_sessions(series):
    n = len(series)
    _, note = predict_demand(series, n)
    fallback_keywords = ("fallback", "single_sample", "no_history")
    is_fallback = any(kw in note for kw in fallback_keywords)
    assert is_fallback == (n < 4)
    assert len(note) > 0
    assert "n=" in note
```

**Invariant**: `∀ series: confidence_note contains {"fallback" | "single_sample" | "no_history"} ⟺ history_samples_count < 4`

---

### Property 7: Fallback summary content is complete and identifiable

*For any* forecast payload (varying `target_date`, `target_weekday`, `items_forecast` length, and deficit ingredient set), the fallback summary produced by `build_fallback_summary` contains the target date, the target weekday, the count of forecasted products, all deficit ingredient names, and the substring `"automático"`.

**Validates: Requirements 6.4, 6.5**

```python
@given(
    payload=st.fixed_dictionaries({
        "target_date": st.dates().map(str),
        "target_weekday": st.sampled_from(["monday","tuesday","wednesday","thursday","friday","saturday","sunday"]),
        "items_forecast": st.lists(item_forecast_strategy(), min_size=0, max_size=10),
        "stock_recommendations": st.lists(stock_rec_strategy(), min_size=0, max_size=10),
    })
)
def test_fallback_summary_content(payload):
    summary = build_fallback_summary(payload)
    assert "automático" in summary
    assert payload["target_date"] in summary
    assert payload["target_weekday"] in summary
    for rec in payload["stock_recommendations"]:
        if rec["status"] == "deficit":
            assert rec["ingredient_name"] in summary
```

**Invariant**: `∀ payload: "automático" ∈ fallback_summary(payload) ∧ target_date ∈ fallback_summary(payload) ∧ ∀ deficit_ingredient ∈ payload: ingredient_name ∈ fallback_summary(payload)`

---

### Property 8: Numeric fields are identical whether or not the LLM is available

*For any* forecast request, the `items_forecast` and `stock_recommendations` fields in `ForecastResponse` are identical regardless of LLM availability; only `executive_summary` may differ.

**Validates: Requirements 4.5, 6.6**

```python
@given(
    payload=forecast_payload_strategy(),
)
async def test_numeric_fields_unaffected_by_llm_availability(payload):
    response_llm_on  = await run_forecast_with_llm(payload, llm_available=True)
    response_llm_off = await run_forecast_with_llm(payload, llm_available=False)
    assert response_llm_on.items_forecast        == response_llm_off.items_forecast
    assert response_llm_on.stock_recommendations == response_llm_off.stock_recommendations
    assert response_llm_on.history_samples_count == response_llm_off.history_samples_count
```

**Invariant**: `∀ input: items_forecast(LLM=on) = items_forecast(LLM=off) ∧ stock_recommendations(LLM=on) = stock_recommendations(LLM=off)`

---

### Property 9: Target weekday in response matches the weekday of the requested target_date

*For any* valid ISO date provided as `target_date`, the `target_weekday` field in `ForecastResponse` equals the lowercase English weekday name for that date as computed by Python's `date.strftime('%A').lower()`.

**Validates: Requirements 1.6, 5.2**

```python
@given(
    target_date=st.dates(min_value=date(2020, 1, 1), max_value=date(2030, 12, 31)),
)
async def test_target_weekday_matches_date(target_date):
    response = await call_forecast({"target_date": str(target_date)})
    expected_weekday = target_date.strftime("%A").lower()
    assert response.target_weekday == expected_weekday
```

**Invariant**: `∀ date d: response.target_weekday = d.strftime("%A").lower()`

---

### Property 10: current_stock derivation matches the formula exactly

*For any* ingredient with known `stock_inicial`, total consumed quantity from `ENTREGADO` orders, and total merma losses, the computed `current_stock` equals `stock_inicial - consumed - mermas` with no additional deductions.

**Validates: Requirements 3.1**

```python
@given(
    stock_inicial=st.floats(min_value=0, max_value=1e6),
    consumed=st.floats(min_value=0, max_value=1e6),
    merma=st.floats(min_value=0, max_value=1e6),
)
def test_current_stock_formula(stock_inicial, consumed, merma):
    current = derive_current_stock(stock_inicial, consumed, merma)
    assert abs(current - (stock_inicial - consumed - merma)) < 1e-9
```

**Invariant**: `∀ stock_inicial, consumed, merma: current_stock = stock_inicial − consumed − merma`

---

### Property 11: projected_need equals the weighted sum of predicted quantities and recipe coefficients

*For any* set of forecasted products and their associated recipe quantities per ingredient, `projected_need` for each ingredient equals the sum of `predicted_qty × recipe_qty` across all products that use that ingredient.

**Validates: Requirements 3.2**

```python
@given(
    forecast_recipe_pairs=st.lists(
        st.tuples(
            st.floats(min_value=0, max_value=1e4),  # predicted_qty
            st.floats(min_value=0, max_value=1e3),  # recipe_qty per ingredient
        ),
        min_size=1, max_size=10,
    )
)
def test_projected_need_formula(forecast_recipe_pairs):
    expected = sum(pq * rq for pq, rq in forecast_recipe_pairs)
    actual = compute_projected_need(forecast_recipe_pairs)
    assert abs(actual - expected) < 1e-6
```

**Invariant**: `∀ products P, ingredient i: projected_need(i) = Σ (predicted_qty(p) × recipe_qty(p, i)) for p ∈ P`

---

### Property 12: StockAdvisor returns exactly one recommendation per distinct referenced ingredient

*For any* non-empty list of forecasted products with associated recipes, `StockAdvisorService.compute_stock()` returns exactly as many `StockRecommendation` items as there are distinct ingredient IDs referenced across all those recipes.

**Validates: Requirements 3.7**

```python
@given(
    items_and_recipes=items_with_recipes_strategy(),
)
async def test_recommendation_count_equals_distinct_ingredients(items_and_recipes):
    items_forecast, mock_recipes = items_and_recipes
    distinct_ingredient_ids = {r.insumo_id for r in mock_recipes}
    recommendations = await compute_stock_with_mock_db(items_forecast, mock_recipes)
    assert len(recommendations) == len(distinct_ingredient_ids)
```

**Invariant**: `∀ items_forecast, recipes: len(compute_stock(items_forecast)) = |{insumo_id : (product_id, insumo_id) ∈ recipes ∧ product_id ∈ items_forecast}|`

---

## Error Handling

### Error Scenario 1: Both `target_date` and `weekday` missing

**Condition**: Client sends `{}` as request body.
**Response**: HTTP 422 Unprocessable Entity with Pydantic detail listing the missing fields.
**Recovery**: Client must resend with at least one of `target_date` or `weekday`.

---

### Error Scenario 2: No historical data for weekday

**Condition**: Zero `ENTREGADO` orders found for the target weekday.
**Response**: HTTP 200 with `history_samples_count = 0`, `items_forecast = []`, `stock_recommendations = []`, and a fallback summary noting the absence of history.
**Recovery**: None required; the response is valid and informative.

---

### Error Scenario 3: MySQL connection failure

**Condition**: Pool exhausted or database unreachable.
**Response**: HTTP 503 Service Unavailable with error detail.
**Recovery**: The connection pool retries on each request; transient failures resolve automatically. Persistent failures require operator intervention.

---

### Error Scenario 4: LLM service unavailable

**Condition**: `httpx` raises `ConnectError` or `TimeoutException` when calling Ollama/vLLM.
**Response**: HTTP 200 with full numeric data and `executive_summary` containing the fallback plain-text string.
**Recovery**: Transparent to the client. No retry needed; the fallback is deterministic.

---

### Error Scenario 5: Product in forecast has no recipe

**Condition**: A product exists in `detalle_pedido` but has no rows in `recetas`.
**Response**: That product's contribution to `stock_recommendations` is zero (skipped silently). A `confidence_note` for the item still appears in `items_forecast`.
**Recovery**: Data quality issue in the database; operator must add the missing recipe rows.

---

## Testing Strategy

### Unit Testing Approach

Each service class is tested in isolation with mocked DB connections and HTTP clients.

Key unit test cases:
- `predict_demand` with `n >= 4` sessions returns a value consistent with the fitted model.
- `predict_demand` with `n = 1` returns the single sample value and correct `confidence_note`.
- `predict_demand` with `n = 0` returns `0.0` and `"no_history(n=0)"`.
- `compute_stock_recommendations` correctly derives `current_stock = stock_inicial - consumed - mermas`.
- `compute_stock_recommendations` assigns `"deficit"` when `current_stock < projected_need`.
- `summarize` returns a non-empty string when the LLM mock raises `ConnectError`.
- `ForecastRequest` raises `ValidationError` when neither `target_date` nor `weekday` is provided.

### Property-Based Testing Approach

**Property Test Library**: `hypothesis`

Properties to verify:
- For any `n_sessions >= 4`, `predicted_qty >= 0`.
- For any inventory state, `suggested_order_qty = max(0, projected_need - current_stock)` holds exactly.
- `status == "deficit"` iff `current_stock < projected_need` — no other combination is possible.
- `summarize()` always returns a `str` of length > 0 regardless of LLM mock behavior.

### Integration Testing Approach

- Spin up a local MySQL instance with the DDL from `db/ddl/Silpancheria_DDL.sql` and seed data covering at least three distinct Mondays.
- Call `POST /forecast` with `{"weekday": "monday"}` and assert the full `ForecastResponse` schema is valid.
- Verify that with 2 seeded Monday sessions the `confidence_note` for affected products contains `"fallback"`.
- Verify the endpoint returns HTTP 200 with fallback summary when the LLM URL is set to an unreachable address.

---

## Performance Considerations

- The MySQL query in `fetch_same_weekday_sessions` performs a full scan on `pedidos` filtered by `DAYOFWEEK`. Adding a functional index on `DAYOFWEEK(fecha_hora)` or a generated column is recommended when the table exceeds ~50,000 rows.
- The `aiomysql` pool size defaults to `min=2, max=10`; adjust via environment variables for concurrent load.
- LLM calls are made asynchronously with a hard `LLM_TIMEOUT_SECONDS` cap (default 10 s) to prevent request stalls.
- Pandas DataFrames are created only for the pivot step; raw SQL aggregation handles grouping so Python receives already-grouped rows.

---

## Security Considerations

- Database credentials are loaded exclusively from environment variables via `pydantic-settings`; they are never hardcoded or logged.
- All SQL queries use parameterized statements (`%s` placeholders with `aiomysql`) — no string interpolation into SQL.
- The LLM prompt includes only the compact JSON payload; no raw user-supplied strings are injected into the prompt.
- The API does not expose any write endpoints; all mutations (stock updates, alert creation) remain outside this module's scope.
- Input validation is enforced at the Pydantic layer before any DB or LLM call is made.

---

## Dependencies

| Package | Version (minimum) | Purpose |
|---|---|---|
| `fastapi` | 0.111 | REST framework |
| `uvicorn` | 0.29 | ASGI server |
| `pydantic` | 2.7 | Schema validation |
| `pydantic-settings` | 2.3 | Env-var config |
| `aiomysql` | 0.2 | Async MySQL driver |
| `pandas` | 2.2 | DataFrame pivoting |
| `scikit-learn` | 1.4 | (optional) LinearRegression |
| `statsmodels` | 0.14 | SimpleExpSmoothing |
| `httpx` | 0.27 | Async HTTP client for LLM |
| `hypothesis` | 6.x | Property-based testing |
| `pytest` | 8.x | Test runner |
| `pytest-asyncio` | 0.23 | Async test support |

**External runtime services**:
- MySQL 8.x (`silpancheria_el_valle` schema, DDL at `db/ddl/Silpancheria_DDL.sql`)
- Ollama or vLLM serving a model at `LLM_BASE_URL` (optional — service degrades gracefully without it)
