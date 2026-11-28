"""Unit tests for ForecastRequest Pydantic validation.

Covers Requirements 1.1, 1.2.
"""

import sys
sys.path.insert(0, '/home/hp/Documentos/Programacion/Hackathones/Nacionaltech/CBB-NacionalTech/restaurante-chatbot')

import pytest
from datetime import date
from pydantic import ValidationError

from schemas.forecast import ForecastRequest


# ---------------------------------------------------------------------------
# ForecastRequest validation — Requirements 1.1, 1.2
# ---------------------------------------------------------------------------

class TestForecastRequestValidation:
    def test_target_date_only_valid(self):
        """Providing only target_date is valid."""
        req = ForecastRequest(target_date=date(2025, 1, 15))
        assert req.target_date == date(2025, 1, 15)
        assert req.weekday is None

    def test_weekday_only_valid(self):
        """Providing only weekday is valid."""
        req = ForecastRequest(weekday="monday")
        assert req.weekday == "monday"
        assert req.target_date is None

    def test_both_fields_provided_raises_error(self):
        """Providing both target_date and weekday raises ValidationError."""
        with pytest.raises(ValidationError) as excinfo:
            ForecastRequest(target_date=date(2025, 1, 15), weekday="monday")
        assert "both were supplied" in str(excinfo.value).lower()

    def test_neither_field_provided_raises_error(self):
        """Providing neither target_date nor weekday raises ValidationError."""
        with pytest.raises(ValidationError) as excinfo:
            ForecastRequest()
        assert "neither was supplied" in str(excinfo.value).lower()

    def test_invalid_date_format_raises_error(self):
        """Invalid date format raises ValidationError."""
        with pytest.raises(ValidationError):
            ForecastRequest(target_date="not-a-date")

    def test_invalid_weekday_literal_raises_error(self):
        """Weekday value outside the allowed literals raises ValidationError."""
        with pytest.raises(ValidationError):
            ForecastRequest(weekday="notaday")

    def test_all_valid_weekday_literals(self):
        """All 7 weekday literals are accepted."""
        valid_weekdays = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]
        for wd in valid_weekdays:
            req = ForecastRequest(weekday=wd)
            assert req.weekday == wd
