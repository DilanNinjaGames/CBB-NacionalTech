"""Demand forecast helpers for the restaurante-chatbot service.

Public surface
--------------
fetch_same_weekday_sessions(target_dow, conn)
    Async SQL helper — returns historical completed-order rows for a given
    MySQL DAYOFWEEK value.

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

import aiomysql
import numpy as np
import pandas as pd
from statsmodels.tsa.holtwinters import SimpleExpSmoothing

from schemas.forecast import ItemForecast

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Task 5.1 — SQL helper
# ---------------------------------------------------------------------------

_SAME_WEEKDAY_SQL = """
    SELECT DATE(p.fecha_hora)   AS session_date,
           dp.producto_id,
           pr.nombre             AS product_name,
           SUM(dp.cantidad)      AS total_qty
    FROM   pedidos p
    JOIN   detalle_pedido dp ON dp.pedido_id  = p.pedido_id
    JOIN   productos      pr ON pr.producto_id = dp.producto_id
    WHERE  p.estado = 'ENTREGADO'
      AND  DAYOFWEEK(p.fecha_hora) = %s
    GROUP  BY session_date, dp.producto_id, pr.nombre
    ORDER  BY session_date ASC
"""


async def fetch_same_weekday_sessions(
    target_dow: int,
    conn: aiomysql.Connection,
) -> list[dict[str, Any]]:
    """Return all same-weekday completed-order rows for *target_dow*.

    Parameters
    ----------
    target_dow:
        MySQL DAYOFWEEK integer (1 = Sunday … 7 = Saturday).
    conn:
        An open ``aiomysql`` connection configured with ``DictCursor``.

    Returns
    -------
    list[dict]
        Each dict has keys ``session_date``, ``producto_id``,
        ``product_name``, and ``total_qty``.  Returns ``[]`` when no rows
        match.
    """
    async with conn.cursor(aiomysql.DictCursor) as cur:
        await cur.execute(_SAME_WEEKDAY_SQL, (target_dow,))
        rows: list[dict[str, Any]] = await cur.fetchall()
    return rows if rows else []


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
        Ordered list of observed quantities, one entry per same-weekday
        session (oldest first).
    n_sessions:
        Number of sessions, equal to ``len(product_series)``.

    Returns
    -------
    tuple[float, str]
        ``(predicted_qty, confidence_note)``
    """
    if n_sessions == 0:
        return 0.0, "no_history(n=0)"

    if n_sessions == 1:
        pred = float(product_series[0])
        pred = max(0.0, round(pred, 2))
        return pred, "single_sample_fallback(n=1)"

    if n_sessions >= 4:
        try:
            series_array = np.array(product_series, dtype=float)
            model = SimpleExpSmoothing(
                series_array,
                initialization_method="estimated",
            )
            fit = model.fit(optimized=True)
            pred = float(fit.forecast(1)[0])
            pred = max(0.0, round(pred, 2))
            return pred, f"exp_smoothing(n={n_sessions})"
        except Exception as exc:
            logger.warning(
                "SimpleExpSmoothing failed (n=%d): %s — falling back to WMA.",
                n_sessions,
                exc,
            )
            # Fall through to WMA with wma_fallback note
            pred = _weighted_moving_average(product_series, n_sessions)
            pred = max(0.0, round(pred, 2))
            return pred, f"wma_fallback(n={n_sessions})"

    # 2 <= n_sessions < 4
    pred = _weighted_moving_average(product_series, n_sessions)
    pred = max(0.0, round(pred, 2))
    return pred, f"wma_fallback(n={n_sessions})"


def _weighted_moving_average(series: list[float], n: int) -> float:
    """Return the linearly-weighted mean of *series*.

    Weights are ``[1, 2, …, n]`` in chronological order (oldest = 1,
    most recent = n), divided by their sum ``n*(n+1)/2``.
    """
    weights = list(range(1, n + 1))          # [1, 2, …, n]
    weight_sum = sum(weights)                # n*(n+1)/2
    weighted_total = sum(w * v for w, v in zip(weights, series))
    return weighted_total / weight_sum


# ---------------------------------------------------------------------------
# Task 5.3 — DemandForecastService
# ---------------------------------------------------------------------------

class DemandForecastService:
    """Orchestrates historical data retrieval and per-product demand prediction.

    Public method
    -------------
    run_forecast(target_date, db)
        Fetches same-weekday completed-order rows, pivots them into a
        per-product time series, runs ``predict_demand`` on each product,
        and returns ``(items_forecast, history_samples_count)``.
    """

    async def run_forecast(
        self,
        target_date: date,
        db: aiomysql.Connection,
    ) -> tuple[list[ItemForecast], int]:
        """Predict demand for every product that appeared on the same weekday.

        Parameters
        ----------
        target_date:
            The date whose weekday is used to filter historical orders.
        db:
            An open ``aiomysql`` connection configured with ``DictCursor``.

        Returns
        -------
        tuple[list[ItemForecast], int]
            ``(items_forecast, history_samples_count)`` where
            ``history_samples_count`` is the number of distinct same-weekday
            session dates found in the database.  Returns ``([], 0)`` when
            no historical orders exist for that weekday.
        """
        # MySQL DAYOFWEEK: 1=Sunday, 2=Monday, …, 7=Saturday
        # Python isoweekday: 1=Monday, …, 7=Sunday
        # Conversion: isoweekday() % 7 + 1
        target_dow: int = target_date.isoweekday() % 7 + 1

        rows = await fetch_same_weekday_sessions(target_dow, db)

        if not rows:
            return [], 0

        # Build a DataFrame from raw rows
        df = pd.DataFrame(rows, columns=["session_date", "producto_id", "product_name", "total_qty"])

        # Normalise session_date to Python date objects (aiomysql may return
        # datetime.date already, but guard against string values just in case)
        if df["session_date"].dtype == object:
            df["session_date"] = pd.to_datetime(df["session_date"]).dt.date

        history_samples_count: int = df["session_date"].nunique()

        # Pivot: rows = session_date, columns = producto_id, values = total_qty
        # fill_value=0 so products absent on a given session day are treated as 0
        pivot = df.pivot_table(
            index="session_date",
            columns="producto_id",
            values="total_qty",
            aggfunc="sum",
            fill_value=0,
        ).sort_index()

        # Build a lookup from producto_id → product_name (take the first seen)
        name_map: dict[str, str] = (
            df.drop_duplicates(subset="producto_id")
            .set_index("producto_id")["product_name"]
            .to_dict()
        )

        items_forecast: list[ItemForecast] = []
        for producto_id in pivot.columns:
            series: list[float] = pivot[producto_id].tolist()
            n_sessions = len(series)
            predicted_qty, confidence_note = predict_demand(series, n_sessions)
            items_forecast.append(
                ItemForecast(
                    item_id=str(producto_id),
                    name=name_map.get(producto_id, str(producto_id)),
                    predicted_qty=predicted_qty,
                    confidence_note=confidence_note,
                )
            )

        return items_forecast, history_samples_count
