# Implementation Plan: restaurante-chatbot

## Overview

Implement the weekday-based demand prediction and stock management module for Silpanchería el Valle as a self-contained Python backend under `restaurante-chatbot/`. The module exposes a single `POST /forecast` FastAPI endpoint that queries MySQL for historical completed orders, computes per-product demand forecasts entirely in Python, cross-references forecasts against current ingredient inventory, and delegates only the narrative executive summary to a local LLM (Ollama/vLLM) with graceful fallback.

Tasks follow the dependency chain: project scaffold → config → DB layer → Pydantic schemas → forecast service → stock advisor → LLM summary → router/app → tests.

---

## Tasks

- [x] 1. Scaffold project structure and copy DDL
  - Create the `restaurante-chatbot/` directory tree with all required subdirectories: `core/`, `db/db/ddl/`, `schemas/`, `services/`, `routers/`, `tests/`
  - Copy `Database/Silpancheria_DDL.sql` to `restaurante-chatbot/db/ddl/Silpancheria_DDL.sql`
  - Create empty `__init__.py` files in every package directory
  - Create placeholder empty files for all modules: `main.py`, `core/config.py`, `db/mysql.py`, `schemas/forecast.py`, `services/demand_forecast.py`, `services/stock_advisor.py`, `services/llm_summary.py`, `routers/forecast.py`
  - Create `requirements.txt` listing all dependencies from the design document: `fastapi>=0.111`, `uvicorn>=0.29`, `pydantic>=2.7`, `pydantic-settings>=2.3`, `aiomysql>=0.2`, `pandas>=2.2`, `statsmodels>=0.14`, `httpx>=0.27`, `hypothesis>=6`, `pytest>=8`, `pytest-asyncio>=0.23`
  - _Requirements: 1.1, 5.1_

- [x] 2. Implement configuration layer
  - [x] 2.1 Write `core/config.py` with the `Settings(BaseSettings)` class
    - Define fields: `DB_HOST: str`, `DB_PORT: int = 3306`, `DB_USER: str`, `DB_PASSWORD: str`, `DB_NAME: str = "silpancheria_el_valle"`, `LLM_BASE_URL: str = "http://localhost:11434"`, `LLM_MODEL: str = "llama3"`, `LLM_TIMEOUT_SECONDS: float = 10.0`
    - Add a `model_validator` that resets `LLM_TIMEOUT_SECONDS` to `10.0` if the parsed value is non-positive
    - Export a module-level `settings = Settings()` singleton
    - _Requirements: 6.7, 6.8_

- [x] 3. Implement async MySQL connection pool
  - [x] 3.1 Write `db/mysql.py` with `init_pool`, `close_pool`, and `get_db`
    - `init_pool(app)`: creates an `aiomysql` pool using `settings` values and stores it on `app.state.pool`; set `minsize=2, maxsize=10`
    - `close_pool(app)`: closes the pool on `app.state.pool`
    - `get_db()`: FastAPI dependency that acquires a connection from the pool and yields it; raises HTTP 503 if the pool is unavailable
    - Use `autocommit=True` and `cursorclass=aiomysql.DictCursor` for all connections
    - _Requirements: 5.9_

- [x] 4. Define Pydantic schemas
  - [x] 4.1 Write `schemas/forecast.py` with all four schema classes
    - `ItemForecast`: fields `item_id: str`, `name: str`, `predicted_qty: float`, `confidence_note: str`
    - `StockRecommendation`: fields `ingredient_name: str`, `current_stock: float`, `projected_need: float`, `suggested_order_qty: float`, `status: Literal["deficit", "low_stock", "ok"]`
    - `ForecastRequest`: fields `target_date: date | None = None`, `weekday: Literal[...] | None = None`; add a `model_validator` that raises `ValidationError` when both are absent or both are present
    - `ForecastResponse`: fields `target_date: date`, `target_weekday: str`, `history_samples_count: int`, `items_forecast: list[ItemForecast]`, `stock_recommendations: list[StockRecommendation]`, `executive_summary: str`
    - _Requirements: 1.5, 1.6, 1.7, 5.4, 5.5, 5.6_

- [x] 5. Implement DemandForecastService
  - [x] 5.1 Write `fetch_same_weekday_sessions()` SQL query helper inside `services/demand_forecast.py`
    - Execute the SQL from Algorithm 1 in the design: `SELECT DATE(p.fecha_hora), dp.producto_id, pr.nombre, SUM(dp.cantidad)` grouped by session date and product, filtered by `estado = 'ENTREGADO'` and `DAYOFWEEK(p.fecha_hora) = target_dow`
    - Use a parameterized `%s` placeholder for `target_dow`
    - Return raw rows as a list of dicts; return an empty list when no rows match
    - _Requirements: 1.1, 1.2, 1.3_

  - [x] 5.2 Write `predict_demand(product_series, n_sessions)` pure function
    - Implement all four branches from Algorithm 2: `SimpleExpSmoothing` for `n >= 4`, WMA with linear weights for `2 <= n < 4`, single-sample pass-through for `n = 1`, and `0.0` for `n = 0`
    - Catch any `statsmodels` exception during fit/forecast and fall back to WMA, updating `confidence_note` to `"wma_fallback(n=...)"` per Requirement 2.2
    - Clamp result to `max(0.0, round(pred, 2))`
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7_

  - [x] 5.3 Write `DemandForecastService.run_forecast(target_date, db)` async method
    - Call `fetch_same_weekday_sessions`, pivot rows into a `pandas` DataFrame indexed by `session_date` with product columns
    - Iterate over product columns, call `predict_demand` per product, and collect `ItemForecast` instances
    - Return `(items_forecast, history_samples_count)` where `history_samples_count` is the number of distinct session dates
    - _Requirements: 1.3, 1.4, 2.1–2.7_

- [x] 6. Implement StockAdvisorService
  - [x] 6.1 Write SQL helper functions inside `services/stock_advisor.py`
    - `fetch_recipes(product_ids, conn)`: query `recetas` for all rows where `producto_id IN (...)`, return a dict mapping `(product_id, insumo_id)` → `recipe_qty`
    - `fetch_insumos(insumo_ids, conn)`: query `Insumo` for the given IDs, return a dict mapping `insumo_id` → `{nombre, stock_inicial, stock_minimo}`; skip and log any `insumo_id` absent from the table per Requirement 3.9
    - `fetch_total_consumed(insumo_ids, conn)`: compute `SUM(dp.cantidad * r.cantidad)` from `detalle_pedido` join `recetas` join `pedidos` where `estado = 'ENTREGADO'` and `r.insumo_id IN (...)`; return a defaultdict to 0.0
    - `fetch_total_mermas(insumo_ids, conn)`: compute `SUM(Mermas.cantidad_perdida)` grouped by `insumo_id`; return a defaultdict to 0.0
    - _Requirements: 3.1, 3.9_

  - [x] 6.2 Write `derive_current_stock(stock_inicial, consumed, merma)` pure function
    - Return `stock_inicial - consumed - merma` with no additional deductions
    - _Requirements: 3.1_

  - [x] 6.3 Write `classify_stock_status(current_stock, projected_need, stock_minimo)` pure function
    - Implement the three-way partition from Algorithm 3 step 7: `"deficit"` if `cs < pn`, `"low_stock"` if `cs >= pn and cs < smin`, `"ok"` otherwise
    - Compute `suggested_order_qty = max(0.0, round(projected_need - current_stock, 2))`
    - Return a `StockRecommendation` with all numeric fields rounded to two decimal places
    - _Requirements: 3.3, 3.4, 3.5, 3.6_

  - [x] 6.4 Write `StockAdvisorService.compute_stock(items_forecast, db)` async method
    - Orchestrate the four SQL helpers, derive `current_stock` per ingredient, project need from forecast × recipe quantities, classify each ingredient, and return exactly one `StockRecommendation` per distinct ingredient referenced by at least one recipe
    - Skip forecasted products that have no recipe rows (Requirement 3.8); skip `insumo_id` values absent from `Insumo` with log warning (Requirement 3.9)
    - _Requirements: 3.1–3.9_

- [x] 7. Implement LLMSummaryService
  - [x] 7.1 Write `build_fallback_summary(payload)` pure function
    - Collect all ingredient names with `status == "deficit"` from `payload["stock_recommendations"]`
    - Construct the fallback string containing: `"automático"`, `payload["target_date"]`, `payload["target_weekday"]`, count of `items_forecast`, deficit ingredient names joined by `, `, and the closing sentence
    - _Requirements: 6.4, 6.5_

  - [x] 7.2 Write `LLMSummaryService.summarize(forecast_payload)` async method
    - Serialize `payload` with `json.dumps` (no extra encoding)
    - Construct the prompt containing the compact JSON and the literal text `"DO NOT recalculate"` per Requirement 4.3
    - POST to `{LLM_BASE_URL}/api/generate` with `httpx.AsyncClient` using `LLM_TIMEOUT_SECONDS`
    - On `httpx.ConnectError`, `httpx.TimeoutException`, or non-2xx response: catch the exception and return `build_fallback_summary(payload)`
    - Always return a non-empty string; never raise exceptions to the caller
    - _Requirements: 4.3, 4.4, 6.1–6.3, 6.7, 6.8_

- [x] 8. Implement ForecastRouter and application entry point
  - [x] 8.1 Write `routers/forecast.py` with the `POST /forecast` route
    - Inject `db: AsyncConnection = Depends(get_db)` and instantiate the three service classes
    - Resolve `target_date` from `ForecastRequest.target_date` (parse) or from the next calendar occurrence of `ForecastRequest.weekday` relative to `date.today()` per Requirement 5.3
    - Derive `target_weekday` as `target_date.strftime("%A").title()` for the response field (Requirement 1.6)
    - Call `DemandForecastService.run_forecast()` → `StockAdvisorService.compute_stock()` → `LLMSummaryService.summarize()` in that order; populate `ForecastResponse` from their outputs
    - Catch unhandled exceptions from the numeric pipeline and return HTTP 500 per Requirement 5.8; `LLMService` failures are absorbed transparently
    - _Requirements: 4.5, 5.1–5.9_

  - [x] 8.2 Write `main.py` to wire the FastAPI application
    - Create the `FastAPI` app instance
    - Register `init_pool` as an `on_startup` lifespan handler and `close_pool` as `on_shutdown`
    - Include `forecast_router` from `routers/forecast.py`
    - _Requirements: 5.1_

- [x] 9. Checkpoint — verify the application starts cleanly
  - Ensure all imports resolve, `uvicorn restaurante-chatbot.main:app --reload` starts without errors, and `POST /forecast` with an invalid body returns HTTP 422.

- [x] 10. Write unit and property-based tests
  - [x] 10.1 Write unit tests for `predict_demand` in `tests/test_demand_forecast.py`
    - Test `n >= 4` returns a non-negative float with `confidence_note` starting with `"exp_smoothing"`
    - Test `n = 1` returns the single sample value with `confidence_note = "single_sample_fallback(n=1)"`
    - Test `n = 0` returns `0.0` with `confidence_note = "no_history(n=0)"`
    - Test that a negative intermediate result is clamped to `0.0`
    - _Requirements: 2.1–2.7_

  - [x]* 10.2 Write property test — Property 1: predicted_qty always non-negative
    - Use `@given(series=st.lists(st.floats(min_value=0, max_value=1e6), min_size=0, max_size=20))`
    - Assert `predicted_qty >= 0.0` and `round(qty, 2) == qty`
    - **Property 1: Demand prediction always returns non-negative predicted_qty**
    - **Validates: Requirements 2.1, 2.2, 2.3, 2.6**
    - _Requirements: 2.1, 2.2, 2.3, 2.6_

  - [x]* 10.3 Write property test — Property 6: fallback method used iff n < 4
    - Use `@given(series=st.lists(st.floats(min_value=0, max_value=1e6), min_size=0, max_size=20))`
    - Assert `any(kw in note for kw in ("fallback", "single_sample", "no_history")) == (n < 4)`
    - **Property 6: Fallback method used iff history_samples_count < 4**
    - **Validates: Requirements 2.1, 2.2, 2.3, 2.4, 2.5**
    - _Requirements: 2.1–2.5_

  - [x] 10.4 Write unit tests for `classify_stock_status` and `derive_current_stock` in `tests/test_stock_advisor.py`
    - Test `"deficit"` assigned when `current_stock < projected_need`
    - Test `"low_stock"` assigned when `current_stock >= projected_need` and `current_stock < stock_minimo`
    - Test `"ok"` assigned when `current_stock >= projected_need` and `current_stock >= stock_minimo`
    - Test `suggested_order_qty = 0.0` when `current_stock >= projected_need`
    - Test `derive_current_stock` returns `stock_inicial - consumed - merma`
    - _Requirements: 3.1, 3.3, 3.4, 3.5, 3.6_

  - [x]* 10.5 Write property test — Property 2: stock status is a complete exclusive partition
    - Use `@given(current_stock=st.floats(...), projected_need=st.floats(...), stock_minimo=st.floats(...))`
    - Assert exactly one of the three statuses is assigned and the conditions match the arithmetic exactly
    - **Property 2: Stock status classification is a complete and exclusive partition**
    - **Validates: Requirements 3.1, 3.4, 3.5, 3.6**
    - _Requirements: 3.4, 3.5, 3.6_

  - [x]* 10.6 Write property test — Property 3: suggested_order_qty equals max(0, projected_need − current_stock)
    - Use `@given(current_stock=st.floats(min_value=0, ...), projected_need=st.floats(min_value=0, ...))`
    - Assert `abs(rec.suggested_order_qty - max(0.0, projected_need - current_stock)) < 1e-9`
    - **Property 3: suggested_order_qty equals max(0, projected_need − current_stock) exactly**
    - **Validates: Requirements 3.1, 3.3**
    - _Requirements: 3.1, 3.3_

  - [x]* 10.7 Write property test — Property 10: current_stock derivation matches formula
    - Use `@given(stock_inicial, consumed, merma all st.floats(min_value=0, max_value=1e6))`
    - Assert `abs(derive_current_stock(s, c, m) - (s - c - m)) < 1e-9`
    - **Property 10: current_stock derivation matches the formula exactly**
    - **Validates: Requirement 3.1**
    - _Requirements: 3.1_

  - [x]* 10.8 Write property test — Property 11: projected_need equals weighted sum of predicted_qty × recipe_qty
    - Use `@given(st.lists(st.tuples(st.floats(min_value=0, max_value=1e4), st.floats(min_value=0, max_value=1e3)), min_size=1, max_size=10))`
    - Assert `abs(compute_projected_need(pairs) - sum(pq * rq for pq, rq in pairs)) < 1e-6`
    - **Property 11: projected_need equals the weighted sum of predicted quantities and recipe coefficients**
    - **Validates: Requirement 3.2**
    - _Requirements: 3.2_

  - [x] 10.9 Write unit tests for `LLMSummaryService` in `tests/test_llm_summary.py`
    - Test that `summarize()` returns a non-empty string when the mock LLM client raises `httpx.ConnectError`
    - Test that `summarize()` returns a non-empty string when the mock returns HTTP 500
    - Test that the fallback summary contains `"automático"`, the target date, and all deficit ingredient names
    - Test that the prompt sent to the LLM contains the substring `"DO NOT recalculate"`
    - _Requirements: 4.3, 6.1–6.5_

  - [x]* 10.10 Write property test — Property 4: summarize() always returns a non-empty string
    - Use `@given(llm_available=st.booleans(), status_code=st.integers(min_value=200, max_value=599))`
    - Assert `isinstance(result, str) and len(result) > 0`
    - **Property 4: LLMSummaryService.summarize() always returns a non-empty string**
    - **Validates: Requirements 6.1, 6.2, 6.3**
    - _Requirements: 6.1, 6.2, 6.3_

  - [x]* 10.11 Write property test — Property 7: fallback summary content is complete and identifiable
    - Use `@given` with a fixed_dictionaries strategy generating `target_date`, `target_weekday`, `items_forecast`, and `stock_recommendations`
    - Assert `"automático" in summary`, target date present, target weekday present, all deficit ingredient names present
    - **Property 7: Fallback summary content is complete and identifiable**
    - **Validates: Requirements 6.4, 6.5**
    - _Requirements: 6.4, 6.5_

  - [x] 10.12 Write unit tests for `ForecastRequest` Pydantic validation in `tests/test_schemas.py`
    - Test HTTP 422 when both fields are absent
    - Test HTTP 422 when both `target_date` and `weekday` are present
    - Test HTTP 422 for invalid `target_date` values (`"2025-13-01"`, `"not-a-date"`)
    - Test valid request with `target_date = "2025-07-21"` parses cleanly
    - Test valid request with `weekday = "monday"` parses cleanly
    - _Requirements: 1.5, 1.7, 5.4, 5.5, 5.6_

- [x] 11. Checkpoint — ensure all tests pass
  - Run `pytest restaurante-chatbot/tests/ -v` and confirm all tests pass. Ask the user if any test failures arise.

- [ ]* 12. Write integration tests with seeded MySQL data
  - [ ]* 12.1 Write `tests/test_integration.py` with a `pytest` fixture that seeds the MySQL instance
    - Insert at least three distinct Monday `ENTREGADO` orders with `detalle_pedido`, matching products, recipes, and `Insumo` rows
    - Insert one seeded ingredient with `current_stock < projected_need` to exercise the `"deficit"` path
    - _Requirements: 1.1, 1.2, 1.4_

  - [ ]* 12.2 Write integration test for the full `/forecast` endpoint
    - Call `POST /forecast {"weekday": "monday"}` using the `AsyncClient` from `httpx` against the live app
    - Assert HTTP 200, valid `ForecastResponse` schema, `history_samples_count >= 3`
    - Assert at least one `ItemForecast.confidence_note` contains `"exp_smoothing"` or `"fallback"`
    - Assert the `"deficit"` ingredient appears in `stock_recommendations`
    - _Requirements: 1.1, 2.1–2.7, 3.1–3.7, 5.7_

  - [ ]* 12.3 Write integration test for LLM fallback path
    - Set `LLM_BASE_URL` to an unreachable address in the test environment
    - Assert HTTP 200 with `executive_summary` containing `"automático"`
    - _Requirements: 6.1–6.6_

- [x] 13. Final checkpoint — ensure all tests pass
  - Run `pytest restaurante-chatbot/tests/ -v --tb=short` and confirm all tests pass. Ask the user if questions arise.

---

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP delivery
- Each task references specific requirements for full traceability
- Checkpoints (tasks 9, 11, 13) are lightweight smoke checks, not full test suites
- Property tests (10.2, 10.3, 10.5–10.8, 10.10, 10.11) validate universal invariants from the design's Correctness Properties section
- Unit tests (10.1, 10.4, 10.9, 10.12) validate specific examples and edge cases; these are **not** optional
- Integration tests (12.x) require a live MySQL instance; skip during CI if the DB is unavailable
- All SQL must use parameterized `%s` placeholders — no string interpolation into queries
- The LLM server is optional; the full numeric pipeline must work without it

---

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2.1"] },
    { "id": 2, "tasks": ["3.1"] },
    { "id": 3, "tasks": ["4.1"] },
    { "id": 4, "tasks": ["5.1", "5.2"] },
    { "id": 5, "tasks": ["5.3", "6.1", "6.2", "6.3"] },
    { "id": 6, "tasks": ["6.4", "7.1"] },
    { "id": 7, "tasks": ["7.2"] },
    { "id": 8, "tasks": ["8.1"] },
    { "id": 9, "tasks": ["8.2"] },
    { "id": 10, "tasks": ["10.1", "10.4", "10.9", "10.12"] },
    { "id": 11, "tasks": ["10.2", "10.3", "10.5", "10.6", "10.7", "10.8", "10.10", "10.11"] },
    { "id": 12, "tasks": ["12.1"] },
    { "id": 13, "tasks": ["12.2", "12.3"] }
  ]
}
```
