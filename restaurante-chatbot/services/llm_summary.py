"""
LLM Summary Service.

Task 7.1: build_fallback_summary() pure function.
Task 7.2: LLMSummaryService.summarize() async method.
"""

from __future__ import annotations

import json

import httpx

from core.config import settings


# ---------------------------------------------------------------------------
# Helper: access a field that may be a dict or a Pydantic model instance
# ---------------------------------------------------------------------------

def _get(obj: object, key: str) -> object:
    """Return obj[key] if obj is a dict, otherwise getattr(obj, key)."""
    if isinstance(obj, dict):
        return obj[key]
    return getattr(obj, key)


# ---------------------------------------------------------------------------
# Public pure function
# ---------------------------------------------------------------------------

def build_fallback_summary(payload: dict) -> str:
    """Build a deterministic fallback summary without calling the LLM.

    Requirements: 6.4, 6.5

    The returned string always contains the substring "automático" and
    includes: target_date, target_weekday, count of items_forecast, and
    the names of all ingredients whose status is "deficit".

    Args:
        payload: dict with keys:
            - "target_date"           (str)
            - "target_weekday"        (str)
            - "items_forecast"        (list[dict | ItemForecast])
            - "stock_recommendations" (list[dict | StockRecommendation])

    Returns:
        A non-empty plain-text summary string.
    """
    target_date: str = str(payload["target_date"])
    target_weekday: str = str(payload["target_weekday"])
    items_forecast: list = payload["items_forecast"]
    stock_recommendations: list = payload["stock_recommendations"]

    product_count: int = len(items_forecast)

    deficit_names: list[str] = [
        str(_get(rec, "ingredient_name"))
        for rec in stock_recommendations
        if str(_get(rec, "status")) == "deficit"
    ]

    if deficit_names:
        deficit_text = "Déficits en: " + ", ".join(deficit_names) + "."
    else:
        deficit_text = "Sin déficits proyectados."

    return (
        f"Resumen automático (LLM no disponible). "
        f"Fecha objetivo: {target_date} ({target_weekday}). "
        f"Productos proyectados: {product_count}. "
        f"{deficit_text} "
        f"Revisar recomendaciones de stock para acciones de compra."
    )


# ---------------------------------------------------------------------------
# LLMSummaryService
# ---------------------------------------------------------------------------

class LLMSummaryService:
    """Sends pre-calculated forecast data to the local LLM and returns a
    natural-language executive summary in Spanish.

    Never raises exceptions to the caller — all LLM failures are caught
    internally and delegated to build_fallback_summary().

    Requirements: 4.3, 4.4, 6.1–6.3, 6.7, 6.8
    """

    async def summarize(self, forecast_payload: dict) -> str:
        """Return an executive summary string for the given forecast payload.

        Args:
            forecast_payload: dict with keys ``target_date``, ``target_weekday``,
                ``items_forecast``, and ``stock_recommendations``.

        Returns:
            A non-empty string — either the LLM-generated summary or the
            deterministic fallback when the LLM is unavailable.
        """
        # Serialize the payload (default=str handles date/Decimal objects).
        compact_json = json.dumps(forecast_payload, default=str)

        # Build the prompt. Must include "DO NOT recalculate" (Requirement 4.3).
        prompt = (
            "You are a restaurant operations assistant. "
            "The following JSON contains pre-calculated demand forecast and stock "
            "analysis. DO NOT recalculate anything. "
            "Write a concise executive summary (3-5 sentences) in Spanish covering: "
            "overall demand outlook, top deficit ingredients, and procurement priority. "
            f"JSON: {compact_json}"
        )

        try:
            async with httpx.AsyncClient() as client:
                response = await client.post(
                    url=f"{settings.LLM_BASE_URL}/api/generate",
                    json={
                        "model": settings.LLM_MODEL,
                        "prompt": prompt,
                        "stream": False,
                    },
                    timeout=settings.LLM_TIMEOUT_SECONDS,
                )

            if response.status_code == 200:
                return response.json()["response"].strip()

            # Non-2xx response — fall through to fallback.
            raise RuntimeError(f"LLM returned non-2xx status: {response.status_code}")

        except (httpx.ConnectError, httpx.TimeoutException):
            return build_fallback_summary(forecast_payload)
        except Exception:  # noqa: BLE001 — broad catch as last resort
            return build_fallback_summary(forecast_payload)
