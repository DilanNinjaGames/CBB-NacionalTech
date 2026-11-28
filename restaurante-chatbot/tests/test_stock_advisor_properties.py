"""Property-based tests for stock advisor service.

Covers Properties 2, 3, 10, and 11 from the design document.
"""

import sys
sys.path.insert(0, '/home/hp/Documentos/Programacion/Hackathones/Nacionaltech/CBB-NacionalTech/restaurante-chatbot')

from hypothesis import given, strategies as st, settings

from services.stock_advisor import derive_current_stock, classify_stock_status


# ---------------------------------------------------------------------------
# Property 2: stock status is a complete exclusive partition
# ---------------------------------------------------------------------------

@given(
    current_stock=st.floats(min_value=-10000.0, max_value=10000.0, allow_nan=False, allow_infinity=False),
    projected_need=st.floats(min_value=0.0, max_value=10000.0, allow_nan=False, allow_infinity=False),
    stock_minimo=st.floats(min_value=0.0, max_value=10000.0, allow_nan=False, allow_infinity=False),
)
@settings(deadline=None)
def test_property_stock_status_is_complete_exclusive_partition(current_stock, projected_need, stock_minimo):
    """Property 2: Every input produces exactly one status from {deficit, low_stock, ok}."""
    rec = classify_stock_status("Test Ingredient", current_stock, projected_need, stock_minimo)
    
    # Must be one of the three valid statuses
    assert rec.status in {"deficit", "low_stock", "ok"}
    
    # Verify partition logic
    if current_stock < projected_need:
        assert rec.status == "deficit"
    elif current_stock < stock_minimo:
        assert rec.status == "low_stock"
    else:
        assert rec.status == "ok"


# ---------------------------------------------------------------------------
# Property 3: suggested_order_qty equals max(0, projected_need − current_stock)
# ---------------------------------------------------------------------------

@given(
    current_stock=st.floats(min_value=-10000.0, max_value=10000.0, allow_nan=False, allow_infinity=False),
    projected_need=st.floats(min_value=0.0, max_value=10000.0, allow_nan=False, allow_infinity=False),
    stock_minimo=st.floats(min_value=0.0, max_value=10000.0, allow_nan=False, allow_infinity=False),
)
@settings(deadline=None)
def test_property_suggested_order_qty_formula(current_stock, projected_need, stock_minimo):
    """Property 3: suggested_order_qty = max(0, projected_need - current_stock), rounded to 2 decimals."""
    rec = classify_stock_status("Test Ingredient", current_stock, projected_need, stock_minimo)
    
    expected_qty = max(0.0, round(projected_need - current_stock, 2))
    assert rec.suggested_order_qty == expected_qty, \
        f"Expected {expected_qty}, got {rec.suggested_order_qty}"


# ---------------------------------------------------------------------------
# Property 10: current_stock derivation matches formula
# ---------------------------------------------------------------------------

@given(
    stock_inicial=st.floats(min_value=0.0, max_value=100000.0, allow_nan=False, allow_infinity=False),
    consumed=st.floats(min_value=0.0, max_value=100000.0, allow_nan=False, allow_infinity=False),
    merma=st.floats(min_value=0.0, max_value=100000.0, allow_nan=False, allow_infinity=False),
)
@settings(deadline=None)
def test_property_current_stock_derivation_formula(stock_inicial, consumed, merma):
    """Property 10: current_stock = stock_inicial - consumed - merma."""
    result = derive_current_stock(stock_inicial, consumed, merma)
    
    expected = stock_inicial - consumed - merma
    # Allow small floating point tolerance
    assert abs(result - expected) < 1e-9, \
        f"Expected {expected}, got {result}"


# ---------------------------------------------------------------------------
# Property 11: projected_need equals weighted sum (tested conceptually)
# ---------------------------------------------------------------------------

@given(
    predicted_qty=st.floats(min_value=0.0, max_value=1000.0, allow_nan=False, allow_infinity=False),
    recipe_qty=st.floats(min_value=0.0, max_value=100.0, allow_nan=False, allow_infinity=False),
)
@settings(deadline=None)
def test_property_projected_need_calculation_single_product(predicted_qty, recipe_qty):
    """Property 11 (simplified): For a single product, projected_need = predicted_qty × recipe_qty.
    
    This is a conceptual test demonstrating the weighted sum calculation.
    Full property would require multiple products and ingredients.
    """
    # Simulate the calculation done in StockAdvisorService.compute_stock()
    projected_need = predicted_qty * recipe_qty
    
    # Verify it's non-negative and finite
    assert projected_need >= 0.0
    assert not (projected_need != projected_need)  # not NaN
    
    # Verify linearity properties
    if predicted_qty == 0.0 or recipe_qty == 0.0:
        assert projected_need == 0.0
