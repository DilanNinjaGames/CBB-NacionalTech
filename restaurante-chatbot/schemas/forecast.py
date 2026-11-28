from datetime import date
from typing import Literal

from pydantic import BaseModel, model_validator


# ---------------------------------------------------------------------------
# Response atoms
# ---------------------------------------------------------------------------

class ItemForecast(BaseModel):
    item_id: str
    name: str
    predicted_qty: float
    confidence_note: str


class StockRecommendation(BaseModel):
    ingredient_name: str
    current_stock: float
    projected_need: float
    suggested_order_qty: float
    status: Literal["deficit", "low_stock", "ok"]


# ---------------------------------------------------------------------------
# Request
# ---------------------------------------------------------------------------

class ForecastRequest(BaseModel):
    target_date: date | None = None
    weekday: (
        Literal[
            "monday",
            "tuesday",
            "wednesday",
            "thursday",
            "friday",
            "saturday",
            "sunday",
        ]
        | None
    ) = None

    @model_validator(mode="after")
    def exactly_one_field_required(self) -> "ForecastRequest":  # noqa: F821
        has_date = self.target_date is not None
        has_weekday = self.weekday is not None

        if not has_date and not has_weekday:
            raise ValueError(
                "Exactly one of 'target_date' or 'weekday' must be provided; "
                "neither was supplied."
            )
        if has_date and has_weekday:
            raise ValueError(
                "Exactly one of 'target_date' or 'weekday' must be provided; "
                "both were supplied."
            )
        return self


# ---------------------------------------------------------------------------
# Top-level response
# ---------------------------------------------------------------------------

class ForecastResponse(BaseModel):
    target_date: date
    target_weekday: str
    history_samples_count: int
    items_forecast: list[ItemForecast]
    stock_recommendations: list[StockRecommendation]
    executive_summary: str
