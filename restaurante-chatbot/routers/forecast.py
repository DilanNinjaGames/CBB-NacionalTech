"""FastAPI router for the POST /forecast endpoint.

Orchestrates DemandForecastService, StockAdvisorService, and
LLMSummaryService to produce a fully-populated ForecastResponse.
"""

from __future__ import annotations

from datetime import date, timedelta

import asyncpg
from fastapi import APIRouter, Depends, HTTPException

from db.postgres import get_db
from schemas.forecast import ForecastRequest, ForecastResponse
from services.demand_forecast import DemandForecastService
from services.llm_summary import LLMSummaryService
from services.stock_advisor import StockAdvisorService

router = APIRouter()

# Mapping from lowercase weekday name to Python weekday number (Monday=0 … Sunday=6)
_WEEKDAY_MAP: dict[str, int] = {
    "monday": 0,
    "tuesday": 1,
    "wednesday": 2,
    "thursday": 3,
    "friday": 4,
    "saturday": 5,
    "sunday": 6,
}


def _next_weekday(weekday_name: str) -> date:
    """Return the next calendar date whose weekday matches *weekday_name*.

    "Next" means the soonest future date with that name, excluding today
    (Requirement 5.3).
    """
    target_weekday = _WEEKDAY_MAP[weekday_name]
    today = date.today()
    # days_ahead will be at least 1 (never 0, because we exclude today)
    days_ahead = (target_weekday - today.weekday()) % 7
    if days_ahead == 0:
        days_ahead = 7
    return today + timedelta(days=days_ahead)


@router.post("/forecast", response_model=ForecastResponse)
async def create_forecast(
    request: ForecastRequest,
    db: asyncpg.Connection = Depends(get_db),
) -> ForecastResponse:
    """Compute weekday-based demand forecast and stock recommendations.

    Accepts either a specific ``target_date`` (ISO format) or a ``weekday``
    name string; exactly one must be present (enforced by ForecastRequest).

    Returns a fully-populated ``ForecastResponse`` with numeric fields sourced
    exclusively from the Python pipeline and ``executive_summary`` from the
    LLM (or a deterministic fallback if the LLM is unavailable).
    """
    # ------------------------------------------------------------------
    # Step 1 — resolve target_date
    # ------------------------------------------------------------------
    if request.target_date is not None:
        target_date: date = request.target_date
    else:
        # request.weekday is guaranteed non-None by the schema validator
        target_date = _next_weekday(request.weekday)  # type: ignore[arg-type]

    # ------------------------------------------------------------------
    # Step 2 — derive weekday label for the response
    # ------------------------------------------------------------------
    target_weekday_str: str = target_date.strftime("%A").title()  # e.g. "Monday"

    # ------------------------------------------------------------------
    # Steps 3-4 — run numeric pipeline (forecast + stock)
    # ------------------------------------------------------------------
    forecast_svc = DemandForecastService()
    stock_svc = StockAdvisorService()
    llm_svc = LLMSummaryService()

    try:
        items_forecast, history_samples_count = await forecast_svc.run_forecast(
            target_date, db
        )
        stock_recommendations = await stock_svc.compute_stock(items_forecast, db)
    except HTTPException:
        # Re-raise HTTP exceptions produced by the DB layer (e.g. 503).
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc

    # ------------------------------------------------------------------
    # Step 5 — build LLM payload (all values must be JSON-serialisable)
    # ------------------------------------------------------------------
    llm_payload = {
        "target_date": str(target_date),
        "target_weekday": target_weekday_str,
        "items_forecast": [item.model_dump() for item in items_forecast],
        "stock_recommendations": [rec.model_dump() for rec in stock_recommendations],
    }

    # ------------------------------------------------------------------
    # Step 6 — get executive summary (LLM failures absorbed internally)
    # ------------------------------------------------------------------
    executive_summary: str = await llm_svc.summarize(llm_payload)

    # ------------------------------------------------------------------
    # Step 7 — assemble and return ForecastResponse
    # ------------------------------------------------------------------
    return ForecastResponse(
        target_date=target_date,
        target_weekday=target_weekday_str,
        history_samples_count=history_samples_count,
        items_forecast=items_forecast,
        stock_recommendations=stock_recommendations,
        executive_summary=executive_summary,
    )
