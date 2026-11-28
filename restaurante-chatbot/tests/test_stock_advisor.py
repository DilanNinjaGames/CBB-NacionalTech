"""Unit tests for derive_current_stock and classify_stock_status.

Covers Requirements 3.1, 3.3, 3.4, 3.5, 3.6.
"""

import sys
sys.path.insert(0, '/home/hp/Documentos/Programacion/Hackathones/Nacionaltech/CBB-NacionalTech/restaurante-chatbot')

from services.stock_advisor import derive_current_stock, classify_stock_status
from schemas.forecast import StockRecommendation


# ---------------------------------------------------------------------------
# derive_current_stock — Requirement 3.1
# ---------------------------------------------------------------------------

class TestDeriveCurrentStock:
    def test_basic(self):
        """stock_inicial − consumed − merma gives the correct result."""
        assert derive_current_stock(1000, 300, 50) == 650.0

    def test_no_consumed_no_merma(self):
        """When there are no orders and no losses, stock equals stock_inicial."""
        assert derive_current_stock(500, 0, 0) == 500.0

    def test_negative_result_allowed(self):
        """Over-consumption produces a negative stock level (no clamping)."""
        assert derive_current_stock(100, 150, 10) == -60.0

    def test_all_zeros(self):
        """All-zero inputs produce zero."""
        assert derive_current_stock(0, 0, 0) == 0.0


# ---------------------------------------------------------------------------
# classify_stock_status — Requirements 3.3, 3.4, 3.5, 3.6
# ---------------------------------------------------------------------------

class TestClassifyStockStatus:
    def test_deficit_status(self):
        """current_stock < projected_need → status 'deficit'."""
        rec = classify_stock_status("Harina", 100, 500, 200)
        assert rec.status == "deficit"
        assert rec.suggested_order_qty == 400.0

    def test_low_stock_status(self):
        """current_stock >= projected_need but < stock_minimo → 'low_stock'."""
        rec = classify_stock_status("Aceite", 600, 200, 800)
        assert rec.status == "low_stock"
        assert rec.suggested_order_qty == 0.0

    def test_ok_status(self):
        """current_stock >= projected_need AND >= stock_minimo → 'ok'."""
        rec = classify_stock_status("Sal", 1000, 200, 400)
        assert rec.status == "ok"
        assert rec.suggested_order_qty == 0.0

    def test_exact_boundary_deficit(self):
        """current_stock just below projected_need triggers 'deficit'."""
        rec = classify_stock_status("Papa", 499.99, 500.0, 300)
        assert rec.status == "deficit"

    def test_exact_boundary_ok(self):
        """current_stock exactly equals projected_need AND >= stock_minimo → 'ok'."""
        rec = classify_stock_status("Carne", 500.0, 500.0, 400)
        assert rec.status == "ok"

    def test_suggested_order_qty_zero_when_sufficient(self):
        """suggested_order_qty is 0.0 whenever current_stock >= projected_need."""
        rec = classify_stock_status("Tomate", 300, 100, 500)
        assert rec.suggested_order_qty == 0.0

    def test_numeric_fields_rounded_to_two_decimal_places(self):
        """All numeric fields in the returned model are rounded to 2 decimal places."""
        rec = classify_stock_status("Cebolla", 100.1234, 499.9999, 200)
        assert rec.current_stock == round(rec.current_stock, 2)
        assert rec.projected_need == round(rec.projected_need, 2)
        assert rec.suggested_order_qty == round(rec.suggested_order_qty, 2)

    def test_returns_stock_recommendation_instance(self):
        """The return value is a StockRecommendation Pydantic model."""
        rec = classify_stock_status("Arroz", 200, 150, 100)
        assert isinstance(rec, StockRecommendation)
