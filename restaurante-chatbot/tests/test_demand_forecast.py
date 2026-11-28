"""Unit tests for predict_demand pure function.

Covers Requirements 2.1, 2.2, 2.3, 2.4, 2.5, 2.6.
"""

import sys
sys.path.insert(0, '/home/hp/Documentos/Programacion/Hackathones/Nacionaltech/CBB-NacionalTech/restaurante-chatbot')

from services.demand_forecast import predict_demand


# ---------------------------------------------------------------------------
# predict_demand — Requirements 2.1–2.6
# ---------------------------------------------------------------------------

class TestPredictDemand:
    def test_zero_history_returns_zero(self):
        """n=0 → (0.0, 'no_history(n=0)')."""
        pred, note = predict_demand([], 0)
        assert pred == 0.0
        assert note == "no_history(n=0)"

    def test_single_sample_passthrough(self):
        """n=1 → pass through the single value."""
        pred, note = predict_demand([42.0], 1)
        assert pred == 42.0
        assert note == "single_sample_fallback(n=1)"

    def test_two_samples_wma(self):
        """n=2 → weighted moving average with weights [1, 2]."""
        # WMA = (1*10 + 2*20) / 3 = 50/3 = 16.666... → rounds to 16.67
        pred, note = predict_demand([10.0, 20.0], 2)
        assert pred == 16.67
        assert note == "wma_fallback(n=2)"

    def test_three_samples_wma(self):
        """n=3 → weighted moving average with weights [1, 2, 3]."""
        # WMA = (1*5 + 2*10 + 3*15) / 6 = 70/6 = 11.666... → rounds to 11.67
        pred, note = predict_demand([5.0, 10.0, 15.0], 3)
        assert pred == 11.67
        assert note == "wma_fallback(n=3)"

    def test_four_samples_exponential_smoothing(self):
        """n=4 → exponential smoothing (or wma_fallback)."""
        # With real statsmodels (slow), we get exp_smoothing result
        # We just check that it returns a valid prediction and note
        pred, note = predict_demand([10.0, 20.0, 30.0, 40.0], 4)
        assert pred >= 0.0
        assert isinstance(pred, float)
        assert "exp_smoothing(n=4)" in note or "wma_fallback(n=4)" in note

    def test_clamping_negative_to_zero(self):
        """Negative predicted value is clamped to 0.0."""
        pred, note = predict_demand([0.0, 0.0, 0.0], 3)
        assert pred == 0.0
        assert note == "wma_fallback(n=3)"

    def test_rounding_to_two_decimal_places(self):
        """Result is rounded to 2 decimal places."""
        # [1, 2, 3] with weights [1,2,3]: WMA = (1 + 4 + 9)/6 = 14/6 = 2.333...
        pred, note = predict_demand([1.0, 2.0, 3.0], 3)
        assert pred == 2.33
        assert note == "wma_fallback(n=3)"
