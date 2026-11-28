# Requirements Document

## Introduction

The `restaurante-chatbot` module provides weekday-based demand prediction and stock management for Silpanchería el Valle. It queries the `silpancheria_el_valle` MySQL database for historical completed orders, computes per-product demand forecasts entirely in Python, cross-references those forecasts against current ingredient inventory to detect stock shortfalls, and delegates only the narrative executive summary to a local LLM (Ollama/vLLM). The service is exposed as a FastAPI REST API with Pydantic validation and degrades gracefully when the LLM is unavailable.

---

## Glossary

- **ForecastService**: The `DemandForecastService` component (`services/demand_forecast.py`) responsible for querying historical orders and computing per-product predicted quantities.
- **StockAdvisor**: The `StockAdvisorService` component (`services/stock_advisor.py`) responsible for deriving current ingredient stock and detecting deficits.
- **LLMService**: The `LLMSummaryService` component (`services/llm_summary.py`) responsible for generating a natural-language executive summary from pre-calculated data.
- **ForecastRouter**: The FastAPI router (`routers/forecast.py`) that orchestrates all service calls and returns the validated HTTP response.
- **API**: The FastAPI application exposing the `POST /forecast` endpoint.
- **DB**: The `silpancheria_el_valle` MySQL database accessed through the async connection pool in `db/mysql.py`.
- **LLM**: The local language model server (Ollama or vLLM) running at `LLM_BASE_URL`.
- **ForecastRequest**: The Pydantic input schema accepting `target_date` (ISO date) or `weekday` (name string), of which exactly one must be provided.
- **ForecastResponse**: The Pydantic output schema containing `target_date`, `target_weekday`, `history_samples_count`, `items_forecast`, `stock_recommendations`, and `executive_summary`.
- **ItemForecast**: A Pydantic schema representing one product's predicted demand, with fields `item_id`, `name`, `predicted_qty`, and `confidence_note`.
- **StockRecommendation**: A Pydantic schema representing one ingredient's stock status, with fields `ingredient_name`, `current_stock`, `projected_need`, `suggested_order_qty`, and `status`.
- **same-weekday session**: A distinct calendar date in the `pedidos` table whose `DAYOFWEEK(fecha_hora)` matches the target weekday and whose `estado` is `'ENTREGADO'`.
- **current_stock**: The derived inventory level computed as `Insumo.stock_inicial` minus total consumed quantities (from `ENTREGADO` orders via `recetas`) minus total losses (`Mermas.cantidad_perdida`).

---

## Requirements

### Requirement 1: Weekday-Filtered Historical Order Retrieval

**User Story:** As a restaurant manager, I want the system to base its demand forecast exclusively on orders from the same day of the week as the target date, so that weekly demand patterns are captured accurately and irrelevant weekday data does not distort the prediction.

#### Acceptance Criteria

1. WHEN a forecast is requested for a target date, THE ForecastService SHALL query only `pedidos` rows where `estado = 'ENTREGADO'` AND `DAYOFWEEK(fecha_hora)` equals the `DAYOFWEEK` of the target date.

2. WHEN a forecast is requested, THE ForecastService SHALL group matching orders by distinct session date and by `producto_id`, returning `SUM(detalle_pedido.cantidad)` per product per session date.

3. WHEN zero same-weekday `ENTREGADO` orders exist for the target weekday, THE ForecastService SHALL return an empty `items_forecast` list and set `history_samples_count` to `0`.

4. THE ForecastResponse SHALL include a `history_samples_count` field equal to the number of distinct session dates whose weekday matches the target weekday.

5. WHEN both `target_date` and `weekday` are absent from the request body, THE API SHALL return HTTP 422 with a Pydantic validation error listing both missing fields.

6. WHEN `target_date` is provided, THE ForecastRouter SHALL derive the target weekday from that date and populate `target_weekday` in the response with the full English weekday name in title case (e.g., `"Monday"`, `"Tuesday"`).

7. WHEN `target_date` is provided but cannot be parsed as a valid calendar date (e.g., non-ISO format, month 13, day 32), THE API SHALL return HTTP 422 with a validation error message indicating the `target_date` field is invalid.

---

### Requirement 2: Demand Prediction with Statistical Fallback

**User Story:** As a restaurant manager, I want the system to predict how many units of each product will be needed, so that I can plan preparation and procurement, even when historical data is sparse.

#### Acceptance Criteria

1. WHEN `history_samples_count >= 4`, THE ForecastService SHALL apply `SimpleExpSmoothing` (from `statsmodels`) to the product's historical quantity series and return the one-step-ahead forecast as `predicted_qty`.

2. WHEN `history_samples_count >= 4` AND `SimpleExpSmoothing` raises an exception during fitting or forecasting, THE ForecastService SHALL fall back to the weighted moving average method and update `confidence_note` to encode the method as `"wma_fallback"` with the actual sample count.

3. WHEN `history_samples_count >= 2` AND `history_samples_count < 4`, THE ForecastService SHALL compute a weighted moving average using integer weights `1, 2, …, n` assigned in chronological order (oldest session gets weight 1, most recent gets weight n), divided by their sum, and return the result as `predicted_qty`.

4. WHEN `history_samples_count = 1`, THE ForecastService SHALL return the single observed quantity as `predicted_qty`.

5. WHEN `history_samples_count = 0`, THE ForecastService SHALL set `predicted_qty` to `0.0` for every product.

6. THE ForecastService SHALL set the `confidence_note` field of each `ItemForecast` to a non-empty string that encodes both the method used and the sample count (e.g., `"exp_smoothing(n=7)"`, `"wma_fallback(n=3)"`, `"single_sample_fallback(n=1)"`, `"no_history(n=0)"`).

7. THE ForecastService SHALL clamp `predicted_qty` to `0.0` if the computed value is negative, and then round to two decimal places.

---

### Requirement 3: Stock Cross-Reference and Deficit Detection

**User Story:** As a restaurant manager, I want to know the current ingredient stock and whether it covers the projected demand, so that I can order supplies before a service gap occurs.

#### Acceptance Criteria

1. THE StockAdvisor SHALL derive `current_stock` for each ingredient as: `Insumo.stock_inicial` minus the sum of `detalle_pedido.cantidad × recetas.cantidad` for all `ENTREGADO` orders referencing that ingredient, minus the sum of `Mermas.cantidad_perdida` for that ingredient; WHERE no `ENTREGADO` orders exist for an ingredient the consumed quantity SHALL be treated as `0`; WHERE no `Mermas` rows exist for an ingredient the merma quantity SHALL be treated as `0`.

2. WHEN `items_forecast` is received as input to the StockAdvisor, THE StockAdvisor SHALL multiply each product's `predicted_qty` by the corresponding `recetas.cantidad` for every ingredient it uses, and sum the results to obtain `projected_need` per ingredient.

3. WHEN `projected_need` has been computed for an ingredient, THE StockAdvisor SHALL set `suggested_order_qty` to `max(0.0, projected_need − current_stock)` for that ingredient.

4. WHEN `current_stock < projected_need`, THE StockAdvisor SHALL assign `status = "deficit"` to that ingredient's `StockRecommendation`.

5. WHEN `current_stock >= projected_need` AND `current_stock < Insumo.stock_minimo`, THE StockAdvisor SHALL assign `status = "low_stock"` to that ingredient's `StockRecommendation`.

6. WHEN `current_stock >= projected_need` AND `current_stock >= Insumo.stock_minimo`, THE StockAdvisor SHALL assign `status = "ok"` to that ingredient's `StockRecommendation`.

7. THE StockAdvisor SHALL return exactly one `StockRecommendation` per distinct ingredient that is referenced by at least one recipe of a forecasted product.

8. WHEN a forecasted product has no rows in the `recetas` table, THE StockAdvisor SHALL omit that product's contribution to `stock_recommendations` without raising an error.

9. WHEN a recipe row references an `Insumo_Id` that does not exist in the `Insumo` table, THE StockAdvisor SHALL omit that ingredient from `stock_recommendations` and record an identifiable error entry in the application log, without failing the overall request.

---

### Requirement 4: Python-Only Numeric Computation with LLM Narrative Delegation

**User Story:** As a system architect, I want all arithmetic to be performed in Python and only the narrative summary to be delegated to the LLM, so that numeric correctness is guaranteed independently of LLM behavior.

#### Acceptance Criteria

1. THE ForecastService SHALL compute all `predicted_qty` values in Python using `pandas` and `statsmodels`; the LLM SHALL NOT be invoked at any point during demand computation.

2. THE StockAdvisor SHALL compute all `current_stock`, `projected_need`, `suggested_order_qty`, and `status` values in Python from raw database rows; the LLM SHALL NOT be invoked at any point during stock computation.

3. WHEN the LLMService constructs the prompt, THE LLMService SHALL include the serialized `items_forecast` and `stock_recommendations` JSON and SHALL include the instruction text `"DO NOT recalculate"` in the prompt sent to the LLM.

4. THE LLMService SHALL serialize the forecast payload using `json.dumps` with no additional encoding of user-supplied strings, and SHALL NOT concatenate any client-provided input directly into the prompt text.

5. THE ForecastRouter SHALL fully populate `target_date`, `target_weekday`, `history_samples_count`, `items_forecast`, and `stock_recommendations` in `ForecastResponse` from the outputs of `ForecastService` and `StockAdvisor` before invoking `LLMService`; `executive_summary` SHALL be the only field whose value is sourced from `LLMService`.

---

### Requirement 5: FastAPI REST Endpoint with Pydantic Validation

**User Story:** As a frontend developer or operations tool, I want a validated REST endpoint that accepts either a specific date or a weekday name, so that I can query demand forecasts without building custom parsing logic on the client side.

#### Acceptance Criteria

1. THE API SHALL expose a `POST /forecast` endpoint that accepts a JSON body conforming to `ForecastRequest`.

2. WHEN `ForecastRequest` contains `target_date` as a string matching the format `YYYY-MM-DD`, THE ForecastRouter SHALL resolve the target weekday from that date and proceed with the forecast.

3. WHEN `ForecastRequest` contains `weekday` (one of `monday`, `tuesday`, `wednesday`, `thursday`, `friday`, `saturday`, `sunday`), THE ForecastRouter SHALL use the next calendar occurrence of that weekday relative to the server's current date as the reference date for the response's `target_date` field, where "next occurrence" means the soonest future date with that weekday name, excluding today.

4. WHEN `ForecastRequest` contains both `target_date` and `weekday`, THE API SHALL return HTTP 422 with a validation error message indicating that exactly one of `target_date` or `weekday` must be provided, and no forecast shall be computed.

5. WHEN `ForecastRequest` contains neither `target_date` nor `weekday`, THE API SHALL return HTTP 422 with a validation error message indicating that exactly one of `target_date` or `weekday` is required, and no forecast shall be computed.

6. WHEN `target_date` is provided but does not match the format `YYYY-MM-DD` or represents a calendar-invalid date (e.g., month 13 or day 32), THE API SHALL return HTTP 422 with a validation error message indicating the expected date format, and no forecast shall be computed.

7. WHEN the numeric pipeline completes successfully, THE API SHALL return HTTP 200 with a response body conforming to `ForecastResponse`.

8. WHEN an unhandled error occurs in the numeric pipeline (ForecastService or StockAdvisor), THE API SHALL return HTTP 500 with an error detail message, and no partial forecast data shall be included in the response body.

9. WHEN the MySQL connection pool is unavailable, THE API SHALL return HTTP 503 with an error detail message, and no partial forecast data shall be included in the response body.

---

### Requirement 6: Graceful LLM Degradation with Fallback Summary

**User Story:** As a restaurant operator, I want the service to return complete numeric forecast data even when the LLM is offline, so that operations are not interrupted by LLM availability.

#### Acceptance Criteria

1. THE LLMService SHALL always return a non-null string to the caller.

2. WHEN the LLM server raises a connection error or times out, THE LLMService SHALL return a fallback summary string without propagating an exception to the caller.

3. WHEN the LLM server returns a non-2xx HTTP status code, THE LLMService SHALL return a fallback summary string without propagating an exception to the caller.

4. IF the LLMService returns a fallback summary, THEN the fallback summary SHALL include the `target_date`, `target_weekday`, the count of forecasted products, and the names of all ingredients with `status = "deficit"`.

5. IF the LLMService returns a fallback summary, THEN the fallback summary SHALL contain the substring `"automático"` to allow callers to detect that the LLM was not used.

6. IF the LLMService returns a fallback summary, THEN THE ForecastRouter SHALL include the `items_forecast` and `stock_recommendations` lists in the `ForecastResponse` with the same values computed by the forecast engine, and SHALL place the fallback summary in the `executive_summary` field.

7. THE LLMService SHALL apply an HTTP timeout of `LLM_TIMEOUT_SECONDS` (default `10.0` seconds) to every LLM request.

8. IF the `LLM_TIMEOUT_SECONDS` environment variable is set to a non-positive number or a non-numeric value, THEN THE LLMService SHALL use the default timeout of `10.0` seconds.
