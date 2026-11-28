"""Integration tests with seeded MySQL data.

Covers Requirements 5.1, 5.2, 5.3, 5.4, 5.5, 6.1.

These tests require:
- MySQL server running and accessible
- Database credentials in environment variables
- Tables created according to Silpancheria_DDL.sql
"""

import sys
sys.path.insert(0, '/home/hp/Documentos/Programacion/Hackathones/Nacionaltech/CBB-NacionalTech/restaurante-chatbot')

import os
import pytest
import aiomysql
from datetime import date, datetime, timedelta
from httpx import AsyncClient

# Skip all integration tests if DB credentials are not available
pytestmark = pytest.mark.skipif(
    not all([
        os.getenv('DB_HOST'),
        os.getenv('DB_USER'),
        os.getenv('DB_PASSWORD'),
    ]),
    reason="Integration tests require DB credentials in environment"
)


@pytest.fixture(scope="module")
async def db_pool():
    """Create a connection pool for integration tests."""
    pool = await aiomysql.create_pool(
        host=os.getenv('DB_HOST', 'localhost'),
        port=int(os.getenv('DB_PORT', 3306)),
        user=os.getenv('DB_USER'),
        password=os.getenv('DB_PASSWORD'),
        db=os.getenv('DB_NAME', 'silpancheria_el_valle'),
        autocommit=True,
        minsize=1,
        maxsize=5,
    )
    yield pool
    pool.close()
    await pool.wait_closed()


@pytest.fixture(scope="module")
async def seed_test_data(db_pool):
    """Seed minimal test data for integration tests."""
    async with db_pool.acquire() as conn:
        async with conn.cursor() as cur:
            # Clean up any existing test data
            await cur.execute("DELETE FROM detalle_pedido WHERE pedido_id LIKE 'TEST_%'")
            await cur.execute("DELETE FROM pedidos WHERE pedido_id LIKE 'TEST_%'")
            await cur.execute("DELETE FROM recetas WHERE producto_id LIKE 'TEST_%'")
            await cur.execute("DELETE FROM productos WHERE producto_id LIKE 'TEST_%'")
            await cur.execute("DELETE FROM Mermas WHERE Merma_Id LIKE 'TEST_%'")
            await cur.execute("DELETE FROM Insumo WHERE Insumo_Id LIKE 'TEST_%'")
            await cur.execute("DELETE FROM proveedores WHERE proveedor_id LIKE 'TEST_%'")
            
            # Insert test provider
            await cur.execute("""
                INSERT INTO proveedores (proveedor_id, nombre, telefono, activo)
                VALUES ('TEST_PROV_01', 'Test Provider', '123456789', TRUE)
            """)
            
            # Insert test ingredients
            await cur.execute("""
                INSERT INTO Insumo (Insumo_Id, nombre, unidad_medicion, costo_inicial_unitario, 
                                    stock_inicial, stock_minimo, proveedor_id)
                VALUES 
                    ('TEST_INS_01', 'Test Harina', 'G', 0.005, 5000.0, 1000.0, 'TEST_PROV_01'),
                    ('TEST_INS_02', 'Test Aceite', 'ML', 0.01, 3000.0, 500.0, 'TEST_PROV_01')
            """)
            
            # Insert test products
            await cur.execute("""
                INSERT INTO productos (producto_id, nombre, categoria, area, precio_venta, costo_base, margen_bruto)
                VALUES 
                    ('TEST_PROD_01', 'Test Salteña', 'PLATOS', 'COCINA', 10.00, 5.00, 50.00),
                    ('TEST_PROD_02', 'Test Jugo', 'BEBIDAS', 'BARRA', 8.00, 3.00, 62.50)
            """)
            
            # Insert test recipes
            await cur.execute("""
                INSERT INTO recetas (producto_id, insumo_id, cantidad)
                VALUES 
                    ('TEST_PROD_01', 'TEST_INS_01', 100.0),
                    ('TEST_PROD_02', 'TEST_INS_02', 50.0)
            """)
            
            # Insert test orders (last 4 Mondays with consistent demand)
            today = date.today()
            days_since_monday = today.weekday()  # 0 = Monday
            last_monday = today - timedelta(days=days_since_monday)
            
            for weeks_ago in range(4):
                order_date = last_monday - timedelta(weeks=weeks_ago)
                pedido_id = f'TEST_PED_{weeks_ago:02d}'
                
                await cur.execute("""
                    INSERT INTO pedidos (pedido_id, fecha_hora, modalidad, estado, total, nombre_cliente, NIT_cliente)
                    VALUES (%s, %s, 'MESA', 'ENTREGADO', 100.00, 'Test Cliente', 12345678)
                """, (pedido_id, datetime.combine(order_date, datetime.min.time())))
                
                # Add consistent quantities: 10 Salteñas, 5 Jugos per Monday
                await cur.execute("""
                    INSERT INTO detalle_pedido (cantidad, precio_unitario, subtotal, pedido_id, producto_id)
                    VALUES 
                        (10, 10.00, 100.00, %s, 'TEST_PROD_01'),
                        (5, 8.00, 40.00, %s, 'TEST_PROD_02')
                """, (pedido_id, pedido_id))
            
            # Insert minimal merma for one ingredient
            await cur.execute("""
                INSERT INTO Mermas (Merma_Id, fecha, cantidad_perdida, motivo, insumo_id)
                VALUES ('TEST_MERMA_01', CURDATE(), 50.0, 'Test waste', 'TEST_INS_01')
            """)
    
    yield  # Tests run here
    
    # Cleanup after tests
    async with db_pool.acquire() as conn:
        async with conn.cursor() as cur:
            await cur.execute("DELETE FROM detalle_pedido WHERE pedido_id LIKE 'TEST_%'")
            await cur.execute("DELETE FROM pedidos WHERE pedido_id LIKE 'TEST_%'")
            await cur.execute("DELETE FROM recetas WHERE producto_id LIKE 'TEST_%'")
            await cur.execute("DELETE FROM productos WHERE producto_id LIKE 'TEST_%'")
            await cur.execute("DELETE FROM Mermas WHERE Merma_Id LIKE 'TEST_%'")
            await cur.execute("DELETE FROM Insumo WHERE Insumo_Id LIKE 'TEST_%'")
            await cur.execute("DELETE FROM proveedores WHERE proveedor_id LIKE 'TEST_%'")


@pytest.mark.asyncio
async def test_forecast_endpoint_returns_valid_response(seed_test_data):
    """Integration test: POST /api/v1/forecast returns valid ForecastResponse.
    
    Covers Requirements 5.1, 5.2, 5.3, 5.4.
    """
    from main import app
    
    async with AsyncClient(app=app, base_url="http://test") as client:
        # Request forecast for next Monday
        response = await client.post(
            "/api/v1/forecast",
            json={"weekday": "monday"}
        )
    
    assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
    
    data = response.json()
    
    # Verify response structure
    assert "target_date" in data
    assert "target_weekday" in data
    assert data["target_weekday"] == "monday"
    assert "history_samples_count" in data
    assert "items_forecast" in data
    assert "stock_recommendations" in data
    assert "executive_summary" in data
    
    # Verify items_forecast contains our test products
    assert len(data["items_forecast"]) > 0
    item_ids = {item["item_id"] for item in data["items_forecast"]}
    assert "TEST_PROD_01" in item_ids or "TEST_PROD_02" in item_ids
    
    # Verify each forecast item has required fields
    for item in data["items_forecast"]:
        assert "item_id" in item
        assert "name" in item
        assert "predicted_qty" in item
        assert item["predicted_qty"] >= 0.0
        assert "confidence_note" in item
    
    # Verify stock recommendations structure
    for rec in data["stock_recommendations"]:
        assert "ingredient_name" in rec
        assert "current_stock" in rec
        assert "projected_need" in rec
        assert "suggested_order_qty" in rec
        assert rec["suggested_order_qty"] >= 0.0
        assert "status" in rec
        assert rec["status"] in {"deficit", "low_stock", "ok"}
    
    # Verify executive summary is non-empty
    assert isinstance(data["executive_summary"], str)
    assert len(data["executive_summary"]) > 0


@pytest.mark.asyncio
async def test_forecast_endpoint_target_date_vs_weekday(seed_test_data):
    """Integration test: Verify target_date and weekday parameters work correctly.
    
    Covers Requirement 5.5.
    """
    from main import app
    
    async with AsyncClient(app=app, base_url="http://test") as client:
        # Test with target_date
        response1 = await client.post(
            "/api/v1/forecast",
            json={"target_date": "2025-02-10"}  # A specific Monday
        )
        assert response1.status_code == 200
        data1 = response1.json()
        assert data1["target_date"] == "2025-02-10"
        assert data1["target_weekday"] == "monday"
        
        # Test with weekday
        response2 = await client.post(
            "/api/v1/forecast",
            json={"weekday": "friday"}
        )
        assert response2.status_code == 200
        data2 = response2.json()
        assert data2["target_weekday"] == "friday"


@pytest.mark.asyncio
async def test_llm_fallback_integration(seed_test_data):
    """Integration test: Verify LLM fallback produces valid summary.
    
    Covers Requirement 6.1.
    """
    from main import app
    
    # Set LLM base URL to invalid to force fallback
    import os
    original_llm_url = os.getenv('LLM_BASE_URL')
    os.environ['LLM_BASE_URL'] = 'http://invalid-llm-host:11434'
    
    try:
        async with AsyncClient(app=app, base_url="http://test") as client:
            response = await client.post(
                "/api/v1/forecast",
                json={"weekday": "monday"}
            )
        
        assert response.status_code == 200
        data = response.json()
        
        # Fallback summary should contain "automático"
        summary = data["executive_summary"]
        assert "automático" in summary.lower(), \
            "Fallback summary should contain 'automático'"
        
        # Should still have valid forecast data
        assert len(data["items_forecast"]) > 0
        assert len(data["stock_recommendations"]) > 0
    
    finally:
        # Restore original LLM URL
        if original_llm_url:
            os.environ['LLM_BASE_URL'] = original_llm_url
        else:
            os.environ.pop('LLM_BASE_URL', None)
