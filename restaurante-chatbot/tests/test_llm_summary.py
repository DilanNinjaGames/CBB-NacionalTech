"""Unit tests for LLMSummaryService and build_fallback_summary.

Covers Requirements 4.1, 4.2, 4.3, 4.4, 6.1, 6.2, 6.3, 6.4, 6.5, 6.7, 6.8.
"""

import sys
sys.path.insert(0, '/home/hp/Documentos/Programacion/Hackathones/Nacionaltech/CBB-NacionalTech/restaurante-chatbot')

import pytest
from unittest.mock import AsyncMock, patch, MagicMock
from datetime import date

from services.llm_summary import LLMSummaryService, build_fallback_summary
from schemas.forecast import ItemForecast, StockRecommendation


# ---------------------------------------------------------------------------
# build_fallback_summary — Requirements 6.4, 6.5
# ---------------------------------------------------------------------------

class TestBuildFallbackSummary:
    def test_contains_automatico_substring(self):
        """Fallback summary always contains 'automático'."""
        payload = {
            "target_date": date(2025, 1, 15),
            "target_weekday": "wednesday",
            "items_forecast": [],
            "stock_recommendations": [],
        }
        summary = build_fallback_summary(payload)
        assert "automático" in summary.lower()

    def test_includes_target_date_and_weekday(self):
        """Fallback summary includes target_date and target_weekday."""
        payload = {
            "target_date": date(2025, 2, 10),
            "target_weekday": "monday",
            "items_forecast": [],
            "stock_recommendations": [],
        }
        summary = build_fallback_summary(payload)
        assert "2025-02-10" in summary
        assert "monday" in summary

    def test_includes_deficit_ingredient_names(self):
        """Fallback summary lists all ingredients with status='deficit'."""
        payload = {
            "target_date": date(2025, 1, 20),
            "target_weekday": "tuesday",
            "items_forecast": [],
            "stock_recommendations": [
                StockRecommendation(
                    ingredient_name="Harina",
                    current_stock=100.0,
                    projected_need=500.0,
                    suggested_order_qty=400.0,
                    status="deficit",
                ),
                StockRecommendation(
                    ingredient_name="Aceite",
                    current_stock=200.0,
                    projected_need=100.0,
                    suggested_order_qty=0.0,
                    status="ok",
                ),
                StockRecommendation(
                    ingredient_name="Sal",
                    current_stock=50.0,
                    projected_need=150.0,
                    suggested_order_qty=100.0,
                    status="deficit",
                ),
            ],
        }
        summary = build_fallback_summary(payload)
        assert "Harina" in summary
        assert "Sal" in summary
        assert "Aceite" not in summary  # status is "ok", not deficit

    def test_no_deficits_message(self):
        """When no ingredients have deficit status, summary reflects that."""
        payload = {
            "target_date": date(2025, 3, 5),
            "target_weekday": "friday",
            "items_forecast": [],
            "stock_recommendations": [
                StockRecommendation(
                    ingredient_name="Arroz",
                    current_stock=1000.0,
                    projected_need=200.0,
                    suggested_order_qty=0.0,
                    status="ok",
                ),
            ],
        }
        summary = build_fallback_summary(payload)
        assert "sin déficits" in summary.lower() or "no déficit" in summary.lower()

    def test_handles_dict_or_pydantic_models(self):
        """build_fallback_summary works with both dict and Pydantic instances."""
        # Using dicts
        payload_dict = {
            "target_date": "2025-01-15",
            "target_weekday": "monday",
            "items_forecast": [{"item_id": "1", "name": "Pizza", "predicted_qty": 10, "confidence_note": "n=3"}],
            "stock_recommendations": [
                {
                    "ingredient_name": "Tomate",
                    "current_stock": 50.0,
                    "projected_need": 100.0,
                    "suggested_order_qty": 50.0,
                    "status": "deficit",
                }
            ],
        }
        summary = build_fallback_summary(payload_dict)
        assert "Tomate" in summary
        assert "automático" in summary.lower()


# ---------------------------------------------------------------------------
# LLMSummaryService.summarize() — Requirements 4.1–4.4, 6.1–6.3, 6.7, 6.8
# ---------------------------------------------------------------------------

class TestLLMSummaryService:
    @pytest.mark.asyncio
    async def test_llm_success_returns_response(self):
        """When LLM returns 200, the service returns the LLM-generated text."""
        service = LLMSummaryService()
        payload = {
            "target_date": date(2025, 1, 10),
            "target_weekday": "thursday",
            "items_forecast": [],
            "stock_recommendations": [],
        }

        mock_response = MagicMock()
        mock_response.status_code = 200
        mock_response.json.return_value = {"response": "  LLM generated summary  "}

        with patch("services.llm_summary.httpx.AsyncClient") as MockClient:
            mock_client_instance = AsyncMock()
            mock_client_instance.post = AsyncMock(return_value=mock_response)
            MockClient.return_value.__aenter__.return_value = mock_client_instance

            summary = await service.summarize(payload)

        assert summary == "LLM generated summary"  # stripped

    @pytest.mark.asyncio
    async def test_llm_connect_error_returns_fallback(self):
        """ConnectError triggers fallback summary."""
        service = LLMSummaryService()
        payload = {
            "target_date": date(2025, 2, 1),
            "target_weekday": "saturday",
            "items_forecast": [],
            "stock_recommendations": [],
        }

        with patch("services.llm_summary.httpx.AsyncClient") as MockClient:
            mock_client_instance = AsyncMock()
            mock_client_instance.post = AsyncMock(side_effect=Exception("Connection failed"))
            MockClient.return_value.__aenter__.return_value = mock_client_instance

            summary = await service.summarize(payload)

        assert "automático" in summary.lower()
        assert "2025-02-01" in summary

    @pytest.mark.asyncio
    async def test_llm_timeout_returns_fallback(self):
        """TimeoutException triggers fallback summary."""
        service = LLMSummaryService()
        payload = {
            "target_date": date(2025, 3, 15),
            "target_weekday": "sunday",
            "items_forecast": [],
            "stock_recommendations": [],
        }

        with patch("services.llm_summary.httpx.AsyncClient") as MockClient:
            mock_client_instance = AsyncMock()
            # Simulate timeout
            import httpx
            mock_client_instance.post = AsyncMock(side_effect=httpx.TimeoutException("Timeout"))
            MockClient.return_value.__aenter__.return_value = mock_client_instance

            summary = await service.summarize(payload)

        assert "automático" in summary.lower()

    @pytest.mark.asyncio
    async def test_llm_non_200_status_returns_fallback(self):
        """Non-2xx HTTP status triggers fallback summary."""
        service = LLMSummaryService()
        payload = {
            "target_date": date(2025, 4, 20),
            "target_weekday": "monday",
            "items_forecast": [],
            "stock_recommendations": [],
        }

        mock_response = MagicMock()
        mock_response.status_code = 500

        with patch("services.llm_summary.httpx.AsyncClient") as MockClient:
            mock_client_instance = AsyncMock()
            mock_client_instance.post = AsyncMock(return_value=mock_response)
            MockClient.return_value.__aenter__.return_value = mock_client_instance

            summary = await service.summarize(payload)

        assert "automático" in summary.lower()

    @pytest.mark.asyncio
    async def test_prompt_includes_do_not_recalculate(self):
        """The prompt sent to the LLM includes 'DO NOT recalculate' (Requirement 4.3)."""
        service = LLMSummaryService()
        payload = {
            "target_date": date(2025, 5, 10),
            "target_weekday": "friday",
            "items_forecast": [],
            "stock_recommendations": [],
        }

        mock_response = MagicMock()
        mock_response.status_code = 200
        mock_response.json.return_value = {"response": "Test response"}

        with patch("services.llm_summary.httpx.AsyncClient") as MockClient:
            mock_client_instance = AsyncMock()
            mock_post = AsyncMock(return_value=mock_response)
            mock_client_instance.post = mock_post
            MockClient.return_value.__aenter__.return_value = mock_client_instance

            await service.summarize(payload)

            # Check that the prompt contains the required phrase
            call_args = mock_post.call_args
            json_payload = call_args.kwargs["json"]
            assert "DO NOT recalculate" in json_payload["prompt"]
