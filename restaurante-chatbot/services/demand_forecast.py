"""Demand forecast helpers for the restaurante-chatbot service.

Public surface
--------------
fetch_same_weekday_sessions(target_dow, conn)
    Async SQL helper — returns historical completed-order rows for a given
    PostgreSQL day of week value (0=Sunday, 6=Saturday).

predict_demand(product_series, n_sessions)
    Pure function — applies the tiered forecasting algorithm (exponential
    smoothing → weighted moving average → single-sample → zero) and returns
    (predicted_qty, confidence_note).

DemandForecastService
    Orchestrating service class with run_forecast() async method.
"""

from __future__ import annotations

import logging
from datetime import date
from typing import Any

import asyncpg
import numpy as np
import pandas as pd
from statsmodels.tsa.holtwinters import SimpleExpSmoothing

from schemas.forecast import ItemForecast

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Task 5.1 — SQL helper (PostgreSQL version)
# ---------------------------------------------------------------------------

_SAME_WEEKDAY_SQL = """
    SELECT DATE(p.fecha_hora)   AS session_date,
           dp.producto_id,
           pr.nombre             AS product_name,
           SUM(dp.cantidad)      AS total_qty
    FROM   pedidos p
    JOIN   detalle_pedido dp ON dp.pedido_id  = p.pedido_id
    JOIN   productos      pr ON pr.producto_id = dp.producto_id
    WHERE  p.estado IN ('ENTREGADO', 'LISTO')
      AND  EXTRACT(DOW FROM p.fecha_hora) = $1
    GROUP  BY session_date, dp.producto_id, pr.nombre
    ORDER  BY session_date ASC
"""


async def fetch_same_weekday_sessions(
    target_dow: int,
    conn: asyncpg.Connection,
) -> list[dict[str, Any]]:
    """Return all same-weekday completed-order rows for *target_dow*.

    Parameters
    ----------
    target_dow:
        PostgreSQL day of week (0 = Sunday … 6 = Saturday).
    conn:
        An open ``asyncpg`` connection.

    Returns
    -------
    list[dict]
        Each dict has keys ``session_date``, ``producto_id``,
        ``product_name``, and ``total_qty``.  Returns ``[]`` when no rows
        match.
    """
    rows = await conn.fetch(_SAME_WEEKDAY_SQL, target_dow)
    return [dict(row) for row in rows] if rows else []


# ---------------------------------------------------------------------------
# Task 5.2 — Forecasting pure function
# ---------------------------------------------------------------------------

def predict_demand(
    product_series: list[float],
    n_sessions: int,
) -> tuple[float, str]:
    """Predict the next demand value from *product_series*.

    Applies the tiered algorithm from Algorithm 2 in the design document:

    * ``n >= 4``  — ``SimpleExpSmoothing`` (statsmodels); falls back to WMA
                     on any exception.
    * ``2 <= n < 4`` — Weighted moving average with linear weights
                        ``[1, 2, …, n]`` in chronological order.
    * ``n == 1``  — Pass-through: return the single observed value.
    * ``n == 0``  — Return ``0.0``.

    The result is clamped to ``max(0.0, round(pred, 2))``.

    Parameters
    ----------
    product_series:
        List of historical demand values in chronological order.
    n_sessions:
        Count of historical sessions (must equal ``len(product_series)``).

    Returns
    -------
    (predicted_qty, confidence_note)
        Predicted quantity (float >= 0.0) and a human-readable note
        describing the method used.
    """
    # Requirement 2.1 — no history → zero
    if n_sessions == 0:
        return (0.0, "no_history(n=0)")

    # Requirement 2.2 — single sample → pass through
    if n_sessions == 1:
        return (max(0.0, round(product_series[0], 2)), f"single_sample_fallback(n={n_sessions})")

    # Requirement 2.3 — 2 or 3 samples → WMA fallback
    if n_sessions < 4:
        return _wma_fallback(product_series, n_sessions)

    # Requirement 2.4 — n >= 4 → exponential smoothing (with WMA fallback)
    try:
        series = pd.Series(product_series)
        model = SimpleExpSmoothing(series)
        fit = model.fit()
        forecast_value: float = float(fit.forecast(steps=1).iloc[0])
        # Requirement 2.5 — clamp negative to 0
        clamped = max(0.0, round(forecast_value, 2))
        return (clamped, f"exp_smoothing(n={n_sessions})")
    except Exception as exc:
        logger.warning(
            "SimpleExpSmoothing failed for n=%d: %s. Using WMA fallback.",
            n_sessions,
            exc,
        )
        return _wma_fallback(product_series, n_sessions)


def _wma_fallback(values: list[float], n: int) -> tuple[float, str]:
    """Weighted moving average fallback with linear weights [1, 2, …, n]."""
    weights = np.arange(1, n + 1, dtype=float)
    weighted_sum = sum(w * v for w, v in zip(weights, values))
    total_weight = weights.sum()
    wma = weighted_sum / total_weight
    # Requirement 2.6 — round to 2 decimals
    clamped = max(0.0, round(wma, 2))
    return (clamped, f"wma_fallback(n={n})")


# ---------------------------------------------------------------------------
# Task 5.3 — DemandForecastService orchestrator
# ---------------------------------------------------------------------------

class DemandForecastService:
    """Orchestrating service for weekday-based demand forecasting."""

    async def run_forecast(
        self,
        target_date: date,
        conn: asyncpg.Connection,
    ) -> tuple[list[ItemForecast], int]:
        """Compute forecasted demand for each product on *target_date*.

        Parameters
        ----------
        target_date:
            The future date to forecast (e.g. next Monday).
        conn:
            Open database connection.

        Returns
        -------
        (items_forecast, history_samples_count)
            List of ``ItemForecast`` models and the count of distinct
            historical sessions used (may differ across products if some
            appear only in recent sessions).
        """
        # Convert Python weekday (0=Monday…6=Sunday) to PostgreSQL DOW
        # PostgreSQL: 0=Sunday, 1=Monday, ..., 6=Saturday
        # Python: 0=Monday, 1=Tuesday, ..., 6=Sunday
        python_dow = target_date.weekday()  # 0=Mon
        # Convert to PostgreSQL DOW: Sunday=0, Monday=1, ..., Saturday=6
        postgres_dow = (python_dow + 1) % 7

        rows = await fetch_same_weekday_sessions(postgres_dow, conn)
        if not rows:
            return ([], 0)

        # Build a DataFrame indexed by (session_date, producto_id)
        df = pd.DataFrame(rows)
        df["session_date"] = pd.to_datetime(df["session_date"])

        # For each product, extract its historical series and forecast
        forecasts: list[ItemForecast] = []
        productos_ids = df["producto_id"].unique()

        for pid in productos_ids:
            subset = df[df["producto_id"] == pid].sort_values("session_date")
            series_values = subset["total_qty"].tolist()
            n_sessions = len(series_values)

            predicted_qty, confidence_note = predict_demand(series_values, n_sessions)

            forecasts.append(
                ItemForecast(
                    item_id=pid,
                    name=subset.iloc[0]["product_name"],
                    predicted_qty=predicted_qty,
                    confidence_note=confidence_note,
                )
            )

        # history_samples_count = number of distinct session dates across all products
        total_sessions = df["session_date"].nunique()

        return (forecasts, total_sessions)
