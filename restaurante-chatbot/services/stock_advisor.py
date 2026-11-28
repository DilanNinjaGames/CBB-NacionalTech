"""Stock advisor helpers for the restaurante-chatbot service.

Public surface
--------------
fetch_recipes(product_ids, conn)
    Async SQL helper — returns recipe quantities keyed by
    (product_id, insumo_id).

fetch_insumos(insumo_ids, conn)
    Async SQL helper — returns ingredient master data; logs a WARNING for
    any requested insumo_id absent from the Insumo table (Requirement 3.9).

fetch_total_consumed(insumo_ids, conn)
    Async SQL helper — returns total consumed quantity per ingredient from
    all ENTREGADO orders.

fetch_total_mermas(insumo_ids, conn)
    Async SQL helper — returns total loss quantity per ingredient from
    the Mermas table.

derive_current_stock(stock_inicial, consumed, merma)
    Pure function — computes current stock from first principles.

classify_stock_status(ingredient_name, current_stock, projected_need, stock_minimo)
    Pure function — classifies one ingredient and returns a
    StockRecommendation.

StockAdvisorService
    Orchestrating service class (assembled in task 6.4).
"""

from __future__ import annotations

import logging
from collections import defaultdict
from typing import Any

import aiomysql

from schemas.forecast import ItemForecast, StockRecommendation

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Task 6.1 — SQL helper functions
# ---------------------------------------------------------------------------

_RECIPES_SQL = """
    SELECT producto_id, insumo_id, cantidad
    FROM   recetas
    WHERE  producto_id IN ({placeholders})
"""

_INSUMOS_SQL = """
    SELECT Insumo_Id, nombre, stock_inicial, stock_minimo
    FROM   Insumo
    WHERE  Insumo_Id IN ({placeholders})
"""

_TOTAL_CONSUMED_SQL = """
    SELECT r.insumo_id,
           SUM(dp.cantidad * r.cantidad) AS total_consumed
    FROM   detalle_pedido dp
    JOIN   recetas r  ON  r.producto_id = dp.producto_id
    JOIN   pedidos  p  ON  p.pedido_id  = dp.pedido_id
    WHERE  p.estado = 'ENTREGADO'
      AND  r.insumo_id IN ({placeholders})
    GROUP  BY r.insumo_id
"""

_TOTAL_MERMAS_SQL = """
    SELECT insumo_id,
           SUM(cantidad_perdida) AS total_merma
    FROM   Mermas
    WHERE  insumo_id IN ({placeholders})
    GROUP  BY insumo_id
"""


async def fetch_recipes(
    product_ids: set[str] | list[str],
    conn: aiomysql.Connection,
) -> dict[tuple[str, str], float]:
    """Return recipe quantities for the given product IDs.

    Parameters
    ----------
    product_ids:
        Collection of ``producto_id`` values to look up.
    conn:
        An open ``aiomysql`` connection.

    Returns
    -------
    dict mapping ``(product_id, insumo_id)`` → ``recipe_qty`` (float).
    Returns ``{}`` when *product_ids* is empty.
    """
    ids = list(product_ids)
    if not ids:
        return {}

    placeholders = ", ".join(["%s"] * len(ids))
    sql = _RECIPES_SQL.format(placeholders=placeholders)

    async with conn.cursor(aiomysql.DictCursor) as cur:
        await cur.execute(sql, ids)
        rows: list[dict[str, Any]] = await cur.fetchall()

    return {
        (row["producto_id"], row["insumo_id"]): float(row["cantidad"])
        for row in rows
    }


async def fetch_insumos(
    insumo_ids: set[str] | list[str],
    conn: aiomysql.Connection,
) -> dict[str, dict[str, Any]]:
    """Return master data for the given ingredient IDs.

    For any ``insumo_id`` that is requested but absent from the ``Insumo``
    table, a WARNING is logged and that ID is excluded from the result
    (Requirement 3.9).

    Parameters
    ----------
    insumo_ids:
        Collection of ``Insumo_Id`` values to look up.
    conn:
        An open ``aiomysql`` connection.

    Returns
    -------
    dict mapping ``insumo_id`` → ``{nombre, stock_inicial, stock_minimo}``.
    Returns ``{}`` when *insumo_ids* is empty.
    """
    ids = list(insumo_ids)
    if not ids:
        return {}

    placeholders = ", ".join(["%s"] * len(ids))
    sql = _INSUMOS_SQL.format(placeholders=placeholders)

    async with conn.cursor(aiomysql.DictCursor) as cur:
        await cur.execute(sql, ids)
        rows: list[dict[str, Any]] = await cur.fetchall()

    result: dict[str, dict[str, Any]] = {
        row["Insumo_Id"]: {
            "nombre": row["nombre"],
            "stock_inicial": float(row["stock_inicial"]),
            "stock_minimo": float(row["stock_minimo"]),
        }
        for row in rows
    }

    # Requirement 3.9 — log any IDs that were requested but not found
    found_ids = set(result.keys())
    for missing_id in set(ids) - found_ids:
        logger.warning(
            "Insumo_Id '%s' not found in Insumo table; "
            "skipping from stock_recommendations.",
            missing_id,
        )

    return result


async def fetch_total_consumed(
    insumo_ids: set[str] | list[str],
    conn: aiomysql.Connection,
) -> defaultdict[str, float]:
    """Return total ingredient consumption from all ENTREGADO orders.

    Parameters
    ----------
    insumo_ids:
        Collection of ``insumo_id`` values to aggregate.
    conn:
        An open ``aiomysql`` connection.

    Returns
    -------
    ``defaultdict(float)`` mapping ``insumo_id`` → total consumed quantity.
    Returns an empty ``defaultdict(float)`` when *insumo_ids* is empty.
    """
    result: defaultdict[str, float] = defaultdict(float)
    ids = list(insumo_ids)
    if not ids:
        return result

    placeholders = ", ".join(["%s"] * len(ids))
    sql = _TOTAL_CONSUMED_SQL.format(placeholders=placeholders)

    async with conn.cursor(aiomysql.DictCursor) as cur:
        await cur.execute(sql, ids)
        rows: list[dict[str, Any]] = await cur.fetchall()

    for row in rows:
        result[row["insumo_id"]] = float(row["total_consumed"] or 0.0)

    return result


async def fetch_total_mermas(
    insumo_ids: set[str] | list[str],
    conn: aiomysql.Connection,
) -> defaultdict[str, float]:
    """Return total loss quantities from the Mermas table.

    Parameters
    ----------
    insumo_ids:
        Collection of ``insumo_id`` values to aggregate.
    conn:
        An open ``aiomysql`` connection.

    Returns
    -------
    ``defaultdict(float)`` mapping ``insumo_id`` → total merma quantity.
    Returns an empty ``defaultdict(float)`` when *insumo_ids* is empty.
    """
    result: defaultdict[str, float] = defaultdict(float)
    ids = list(insumo_ids)
    if not ids:
        return result

    placeholders = ", ".join(["%s"] * len(ids))
    sql = _TOTAL_MERMAS_SQL.format(placeholders=placeholders)

    async with conn.cursor(aiomysql.DictCursor) as cur:
        await cur.execute(sql, ids)
        rows: list[dict[str, Any]] = await cur.fetchall()

    for row in rows:
        result[row["insumo_id"]] = float(row["total_merma"] or 0.0)

    return result


# ---------------------------------------------------------------------------
# Task 6.2 — derive_current_stock()
# ---------------------------------------------------------------------------

def derive_current_stock(
    stock_inicial: float,
    consumed: float,
    merma: float,
) -> float:
    """Compute current ingredient stock from first principles.

    Formula: ``stock_inicial − consumed − merma``

    No clamping is applied; the result may be negative if stock has been
    over-consumed.

    Parameters
    ----------
    stock_inicial:
        The ``Insumo.stock_inicial`` value from the database.
    consumed:
        Total quantity consumed by all ENTREGADO orders (via recetas).
    merma:
        Total quantity lost as recorded in the Mermas table.

    Returns
    -------
    float
        Current stock level.
    """
    return stock_inicial - consumed - merma


# ---------------------------------------------------------------------------
# Task 6.3 — classify_stock_status()
# ---------------------------------------------------------------------------

def classify_stock_status(
    ingredient_name: str,
    current_stock: float,
    projected_need: float,
    stock_minimo: float,
) -> StockRecommendation:
    """Classify one ingredient's stock situation and build a recommendation.

    Status assignment (mutually exclusive, complete partition):

    * ``"deficit"``    — ``current_stock < projected_need``
    * ``"low_stock"``  — ``current_stock >= projected_need``
                          AND ``current_stock < stock_minimo``
    * ``"ok"``         — ``current_stock >= projected_need``
                          AND ``current_stock >= stock_minimo``

    Parameters
    ----------
    ingredient_name:
        Human-readable ingredient name (passed through as-is).
    current_stock:
        Derived current stock level (may be negative).
    projected_need:
        Total ingredient quantity required to fulfil the forecast.
    stock_minimo:
        Minimum acceptable stock threshold from the Insumo table.

    Returns
    -------
    StockRecommendation
        Fully populated Pydantic model with all numeric fields rounded to
        two decimal places.
    """
    suggested_order_qty = max(0.0, round(projected_need - current_stock, 2))

    if current_stock < projected_need:
        status = "deficit"
    elif current_stock < stock_minimo:
        status = "low_stock"
    else:
        status = "ok"

    return StockRecommendation(
        ingredient_name=ingredient_name,
        current_stock=round(current_stock, 2),
        projected_need=round(projected_need, 2),
        suggested_order_qty=suggested_order_qty,
        status=status,
    )


# ---------------------------------------------------------------------------
# Task 6.4 — StockAdvisorService.compute_stock()
# ---------------------------------------------------------------------------

class StockAdvisorService:
    """Orchestrates all stock-advisor helpers to produce per-ingredient
    recommendations from a demand forecast.

    Algorithm 3 from the design document is implemented step-by-step:
    1. Extract product IDs from the forecast.
    2. Fetch recipes for those products.
    3. Derive the set of referenced ingredient IDs.
    4. Fetch ingredient master data, consumed quantities, and merma losses.
    5. Derive current_stock per ingredient.
    6. Accumulate projected_need from forecast × recipe quantities.
    7. Classify each ingredient and return one StockRecommendation per ID.
    """

    async def compute_stock(
        self,
        items_forecast: list[ItemForecast],
        db: aiomysql.Connection,
    ) -> list[StockRecommendation]:
        """Return stock recommendations for all ingredients referenced by the
        forecasted products.

        Parameters
        ----------
        items_forecast:
            Output of ``DemandForecastService.run_forecast()`` — one entry per
            forecasted product.
        db:
            An open ``aiomysql`` connection.

        Returns
        -------
        list[StockRecommendation]
            Exactly one ``StockRecommendation`` per distinct ingredient that is
            referenced by at least one recipe of a forecasted product.  Products
            with no recipe rows are silently skipped (Requirement 3.8).
            Ingredient IDs absent from the ``Insumo`` table are logged and
            excluded (Requirement 3.9).
        """
        # Step 1 — extract product IDs
        product_ids: set[str] = {item.item_id for item in items_forecast}

        # Step 2 — fetch recipes; (product_id, insumo_id) → recipe_qty
        recipes: dict[tuple[str, str], float] = await fetch_recipes(product_ids, db)

        # Step 3 — if no recipes exist, there's nothing to recommend
        if not recipes:
            return []

        insumo_ids: set[str] = {insumo_id for (_, insumo_id) in recipes.keys()}

        # Steps 4a-4c — fetch master data, consumed quantities, and mermas
        insumos = await fetch_insumos(insumo_ids, db)
        consumed = await fetch_total_consumed(insumo_ids, db)
        mermas = await fetch_total_mermas(insumo_ids, db)

        # Step 5 — derive current stock per ingredient (only for found insumos)
        current_stock: dict[str, float] = {
            insumo_id: derive_current_stock(
                insumos[insumo_id]["stock_inicial"],
                consumed[insumo_id],
                mermas[insumo_id],
            )
            for insumo_id in insumos
        }

        # Step 6 — accumulate projected need from forecast × recipe quantities
        projected_need: defaultdict[str, float] = defaultdict(float)
        for item in items_forecast:
            for (pid, insumo_id), recipe_qty in recipes.items():
                if pid == item.item_id:
                    projected_need[insumo_id] += item.predicted_qty * recipe_qty

        # Step 7 — classify each ingredient and build the result list
        recommendations: list[StockRecommendation] = []
        for insumo_id, insumo_data in insumos.items():
            rec = classify_stock_status(
                ingredient_name=insumo_data["nombre"],
                current_stock=current_stock[insumo_id],
                projected_need=projected_need[insumo_id],
                stock_minimo=insumo_data["stock_minimo"],
            )
            recommendations.append(rec)

        return recommendations
