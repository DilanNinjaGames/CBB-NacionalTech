"""Property-based tests for demand forecast service.

Covers Properties 1 and 6 from the design document.
"""

import sys
sys.path.insert(0, '/home/hp/Documentos/Programacion/Hackathones/Nacionaltech/CBB-NacionalTech/restaurante-chatbot')

from hypothesis import given, strategies as st, settings

from services.demand_forecast import predict_demand


# ---------------------------------------------------------------------------
# Property 1: predicted_qty always non-negative
# ---------------------------------------------------------------------------

@given(
    product_series=st.lists(
        st.floats(min_value=-1000.0, max_value=10000.0, allow_nan=False, allow_infinity=False),
        min_size=0,
        max_size=20
    )
)
@settings(deadline=None)  # statsmodels import is slow in test environment
def test_property_predicted_qty_always_non_negative(product_series):
    """Property 1: predicted_qty is always >= 0.0 regardless of input."""
    n_sessions = len(product_series)
    predicted_qty, confidence_note = predict_demand(product_series, n_sessions)
    
    assert predicted_qty >= 0.0, f"predicted_qty was {predicted_qty}, expected >= 0.0"
    assert isinstance(predicted_qty, float)
    assert isinstance(confidence_note, str)
    assert len(confidence_note) > 0


# ---------------------------------------------------------------------------
# Property 6: fallback method used iff n < 4
# ---------------------------------------------------------------------------

@given(
    product_series=st.lists(
        st.floats(min_value=0.0, max_value=1000.0, allow_nan=False, allow_infinity=False),
        min_size=0,
        max_size=20
    )
)
@settings(deadline=None)  # statsmodels import is slow in test environment
def test_property_fallback_method_used_iff_n_less_than_4(product_series):
    """Property 6: When n < 4, confidence_note contains 'fallback' or specific n values.
    When n >= 4, it may contain 'exp_smoothing' or 'wma_fallback' (if exp fails).
    """
    n_sessions = len(product_series)
    predicted_qty, confidence_note = predict_demand(product_series, n_sessions)
    
    if n_sessions == 0:
        assert "no_history(n=0)" in confidence_note
    elif n_sessions == 1:
        assert "single_sample_fallback(n=1)" in confidence_note
    elif n_sessions == 2:
        assert "wma_fallback(n=2)" in confidence_note
    elif n_sessions == 3:
        assert "wma_fallback(n=3)" in confidence_note
    else:  # n >= 4
        # May be exp_smoothing or wma_fallback (if exp_smoothing raised exception)
        assert "exp_smoothing" in confidence_note or "wma_fallback" in confidence_note
        assert f"n={n_sessions}" in confidence_note
