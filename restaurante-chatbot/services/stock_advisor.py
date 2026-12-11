"""Stock advisory helpers for the restaurante-chatbot service.

Public surface
--------------
derive_current_stock(stock_inicial, consumed, merma)
    Pure function — computes current stock from initial stock minus consumed
    minus waste.

classify_stock_status(ingredient_name, current_stock, projected_need, stock_minimo)
    Pure function — returns a StockRecommendation with status
    ('deficit', 'low_stock', 'ok') and suggested_order_qty.

StockAdvisorService
    Orchestrating service class with compute_stock() async method.
"""

from __future__ import annotations

import logging
from typing import Any

import asyncpg

from schemas.forecast import ItemForecast, StockRecommendation

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Task 7.1 — Pure functions (unchanged)
# ---------------------------------------------------------------------------

def derive_current_stock(
    stock_inicial: float,
    consumed: float,
    merma: float,
) -> float:
    """Compute current stock: stock_inicial − consumed − merma.

    Parameters
    ----------
    stock_inicial:
        Initial stock quantity from the ``insumo`` table.
    consumed:
        Total quantity consumed across all completed orders.
    merma:
        Total waste quantity from the ``mermas`` table.

    Returns
    -------
    float
        The current stock level (may be negative if over-consumed).
    """
    return stock_inicial - consumed - merma


def classify_stock_status(
    ingredient_name: str,
    current_stock: float,
    projected_need: float,
    stock_minimo: float,
) -> StockRecommendation:
    """Classify the stock status and calculate suggested order quantity.

    Parameters
    ----------
    ingredient_name:
        Name of the ingredient.
    current_stock:
        Current stock level.
    projected_need:
        Projected demand for the target date.
    stock_minimo:
        Minimum safety stock threshold.

    Returns
    -------
    StockRecommendation
        A Pydantic model with status and suggested_order_qty.
    """
    # Round all numeric fields to 2 decimal places
    current_stock = round(current_stock, 2)
    projected_need = round(projected_need, 2)
    stock_minimo = round(stock_minimo, 2)

    # Calculate suggested order quantity
    suggested_order_qty = round(max(0.0, projected_need - current_stock), 2)

    # Determine status
    if current_stock < projected_need:
        status = "deficit"
    elif current_stock < stock_minimo:
        status = "low_stock"
    else:
        status = "ok"

    return StockRecommendation(
        ingredient_name=ingredient_name,
        current_stock=current_stock,
        projected_need=projected_need,
        suggested_order_qty=suggested_order_qty,
        status=status,
    )


# ---------------------------------------------------------------------------
# Task 7.2 — StockAdvisorService (PostgreSQL version)
# ---------------------------------------------------------------------------

_RECIPES_SQL = """
    SELECT producto_id, insumo_id, cantidad
    FROM   recetas
    WHERE  producto_id = ANY($1::varchar[])
"""

_HAS_STOCK_ACTUAL_SQL = """
    SELECT EXISTS (
        SELECT 1
        FROM   information_schema.columns
        WHERE  table_schema = current_schema()
          AND  table_name = 'insumo'
          AND  column_name = 'stock_actual'
    )
"""

_INSUMOS_SQL = """
    SELECT insumo_id, nombre, stock_inicial, stock_minimo
    FROM   insumo
    WHERE  insumo_id = ANY($1::varchar[])
"""

_INSUMOS_WITH_ACTUAL_SQL = """
    SELECT insumo_id, nombre, stock_inicial, stock_minimo, stock_actual
    FROM   insumo
    WHERE  insumo_id = ANY($1::varchar[])
"""

_TOTAL_CONSUMED_SQL = """
    SELECT r.insumo_id,
           SUM(dp.cantidad * r.cantidad) AS total_consumed
    FROM   detalle_pedido dp
    JOIN   recetas r ON r.producto_id = dp.producto_id
    WHERE  r.insumo_id = ANY($1::varchar[])
    GROUP  BY r.insumo_id
"""

_TOTAL_MERMAS_SQL = """
    SELECT insumo_id,
           SUM(cantidad_perdida) AS total_merma
    FROM   mermas
    WHERE  insumo_id = ANY($1::varchar[])
    GROUP  BY insumo_id
"""


class StockAdvisorService:
    """Orchestrating service for stock recommendations."""

    async def compute_stock(
        self,
        items_forecast: list[ItemForecast],
        conn: asyncpg.Connection,
    ) -> list[StockRecommendation]:
        """Generate stock recommendations for all ingredients.

        Parameters
        ----------
        items_forecast:
            List of forecasted items from DemandForecastService.
        conn:
            Open database connection.

        Returns
        -------
        list[StockRecommendation]
            Recommendations for each ingredient used in the forecasted items.
        """
        if not items_forecast:
            return []

        # Extract product IDs
        product_ids = [item.item_id for item in items_forecast]

        # Fetch recipes
        recipe_rows = await conn.fetch(_RECIPES_SQL, product_ids)
        if not recipe_rows:
            return []

        # Build projected need per ingredient
        projected_needs: dict[str, float] = {}
        for recipe in recipe_rows:
            insumo_id = recipe["insumo_id"]
            producto_id = recipe["producto_id"]
            recipe_qty = float(recipe["cantidad"])

            # Find the forecast for this product
            forecast_item = next(
                (item for item in items_forecast if item.item_id == producto_id),
                None,
            )
            if forecast_item:
                projected_needs[insumo_id] = projected_needs.get(insumo_id, 0.0) + (
                    forecast_item.predicted_qty * recipe_qty
                )

        if not projected_needs:
            return []

        ingredient_ids = list(projected_needs.keys())

        # Fetch ingredient data (use stock_actual from backend schema when available)
        has_stock_actual = bool(await conn.fetchval(_HAS_STOCK_ACTUAL_SQL))
        insumo_rows = await conn.fetch(
            _INSUMOS_WITH_ACTUAL_SQL if has_stock_actual else _INSUMOS_SQL,
            ingredient_ids,
        )
        insumos_map = {row["insumo_id"]: dict(row) for row in insumo_rows}

        consumed_map: dict[str, float] = {}
        merma_map: dict[str, float] = {}
        needs_derived_stock = any(
            row.get("stock_actual") is None for row in insumos_map.values()
        )
        if needs_derived_stock:
            consumed_rows = await conn.fetch(_TOTAL_CONSUMED_SQL, ingredient_ids)
            consumed_map = {row["insumo_id"]: float(row["total_consumed"]) for row in consumed_rows}

            merma_rows = await conn.fetch(_TOTAL_MERMAS_SQL, ingredient_ids)
            merma_map = {row["insumo_id"]: float(row["total_merma"]) for row in merma_rows}

        # Generate recommendations
        recommendations: list[StockRecommendation] = []
        for insumo_id, projected_need in projected_needs.items():
            insumo = insumos_map.get(insumo_id)
            if not insumo:
                continue

            stock_minimo = float(insumo["stock_minimo"])
            if insumo.get("stock_actual") is not None:
                current_stock = float(insumo["stock_actual"])
            else:
                stock_inicial = float(insumo["stock_inicial"])
                consumed = consumed_map.get(insumo_id, 0.0)
                merma = merma_map.get(insumo_id, 0.0)
                current_stock = derive_current_stock(stock_inicial, consumed, merma)

            rec = classify_stock_status(
                ingredient_name=insumo["nombre"],
                current_stock=current_stock,
                projected_need=projected_need,
                stock_minimo=stock_minimo,
            )
            recommendations.append(rec)

        return recommendations
