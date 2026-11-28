"""Property-based tests for LLM summary service.

Covers Properties 4 and 7 from the design document.
"""

import sys
sys.path.insert(0, '/home/hp/Documentos/Programacion/Hackathones/Nacionaltech/CBB-NacionalTech/restaurante-chatbot')

from datetime import date
from hypothesis import given, strategies as st, settings

from services.llm_summary import build_fallback_summary


# Strategy for generating valid payloads
def payload_strategy():
    return st.fixed_dictionaries({
        'target_date': st.dates(min_value=date(2020, 1, 1), max_value=date(2030, 12, 31)),
        'target_weekday': st.sampled_from(['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']),
        'items_forecast': st.lists(
            st.fixed_dictionaries({
                'item_id': st.text(min_size=1, max_size=10),
                'name': st.text(min_size=1, max_size=50),
                'predicted_qty': st.floats(min_value=0.0, max_value=1000.0, allow_nan=False, allow_infinity=False),
                'confidence_note': st.text(min_size=1, max_size=50),
            }),
            min_size=0,
            max_size=10
        ),
        'stock_recommendations': st.lists(
            st.fixed_dictionaries({
                'ingredient_name': st.text(min_size=1, max_size=50),
                'current_stock': st.floats(min_value=-1000.0, max_value=10000.0, allow_nan=False, allow_infinity=False),
                'projected_need': st.floats(min_value=0.0, max_value=10000.0, allow_nan=False, allow_infinity=False),
                'suggested_order_qty': st.floats(min_value=0.0, max_value=10000.0, allow_nan=False, allow_infinity=False),
                'status': st.sampled_from(['deficit', 'low_stock', 'ok']),
            }),
            min_size=0,
            max_size=10
        ),
    })


# ---------------------------------------------------------------------------
# Property 4: summarize() always returns a non-empty string
# ---------------------------------------------------------------------------

@given(payload=payload_strategy())
@settings(deadline=None)
def test_property_fallback_summary_always_non_empty(payload):
    """Property 4: build_fallback_summary() always returns a non-empty string."""
    summary = build_fallback_summary(payload)
    
    assert isinstance(summary, str)
    assert len(summary) > 0
    assert summary.strip() != ""


# ---------------------------------------------------------------------------
# Property 7: fallback summary content is complete and identifiable
# ---------------------------------------------------------------------------

@given(payload=payload_strategy())
@settings(deadline=None)
def test_property_fallback_summary_content_complete(payload):
    """Property 7: Fallback summary contains 'automático', target_date, target_weekday,
    and deficit ingredient names.
    """
    summary = build_fallback_summary(payload)
    
    # Must contain "automático" substring
    assert "automático" in summary.lower(), "Missing 'automático' identifier"
    
    # Must contain target_date (as string)
    target_date_str = str(payload['target_date'])
    assert target_date_str in summary, f"Missing target_date {target_date_str}"
    
    # Must contain target_weekday
    target_weekday = payload['target_weekday']
    assert target_weekday in summary.lower(), f"Missing target_weekday {target_weekday}"
    
    # Must contain all deficit ingredient names
    deficit_ingredients = [
        rec['ingredient_name']
        for rec in payload['stock_recommendations']
        if rec['status'] == 'deficit'
    ]
    
    for ingredient_name in deficit_ingredients:
        assert ingredient_name in summary, \
            f"Missing deficit ingredient '{ingredient_name}' in summary"
    
    # If no deficits, should indicate that
    if not deficit_ingredients:
        # Should mention no deficits (various acceptable phrasings)
        assert any(phrase in summary.lower() for phrase in [
            'sin déficit', 'no déficit', 'sin déficits', 'no déficits'
        ]), "Missing 'no deficits' message when there are no deficits"
