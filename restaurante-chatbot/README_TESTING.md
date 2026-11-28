# Testing Guide - Restaurante Chatbot API

## Setup

### 1. Database Configuration

Set the following environment variables:

```bash
export DB_HOST=localhost
export DB_PORT=3306
export DB_USER=your_db_user
export DB_PASSWORD=your_db_password
export DB_NAME=silpancheria_el_valle
```

### 2. Optional: LLM Service

If you have a local LLM service (Ollama/vLLM):

```bash
export LLM_BASE_URL=http://localhost:11434
```

If not set, the API will use automatic fallback summaries.

## Starting the Server

### Option 1: Using the start script

```bash
cd /home/hp/Documentos/Programacion/Hackathones/Nacionaltech/CBB-NacionalTech/restaurante-chatbot
./start_server.sh
```

### Option 2: Manual start

```bash
cd /home/hp/Documentos/Programacion/Hackathones/Nacionaltech/CBB-NacionalTech/restaurante-chatbot
source /tmp/rc_venv/bin/activate
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

The server will start on `http://localhost:8000`

## API Documentation

Once the server is running, visit:
- **Swagger UI**: http://localhost:8000/docs
- **ReDoc**: http://localhost:8000/redoc

## Testing the API

### Example 1: Forecast by weekday

```bash
curl -X POST http://localhost:8000/api/v1/forecast \
  -H "Content-Type: application/json" \
  -d '{"weekday": "monday"}'
```

### Example 2: Forecast by specific date

```bash
curl -X POST http://localhost:8000/api/v1/forecast \
  -H "Content-Type: application/json" \
  -d '{"target_date": "2025-02-10"}'
```

### Example 3: Using httpie (if installed)

```bash
http POST http://localhost:8000/api/v1/forecast weekday=friday
```

## Expected Response Structure

```json
{
  "target_date": "2025-02-10",
  "target_weekday": "Monday",
  "history_samples_count": 4,
  "items_forecast": [
    {
      "item_id": "PROD_001",
      "name": "Salteña de Pollo",
      "predicted_qty": 25.5,
      "confidence_note": "exp_smoothing(n=4)"
    }
  ],
  "stock_recommendations": [
    {
      "ingredient_name": "Harina",
      "current_stock": 850.0,
      "projected_need": 1200.0,
      "suggested_order_qty": 350.0,
      "status": "deficit"
    }
  ],
  "executive_summary": "Resumen automático: Para el lunes 2025-02-10..."
}
```

## Running Tests

### Unit and Property Tests (no DB required)

```bash
export DB_HOST=localhost DB_USER=test DB_PASSWORD=test
cd /home/hp/Documentos/Programacion/Hackathones/Nacionaltech/CBB-NacionalTech/restaurante-chatbot
/tmp/rc_venv/bin/pytest tests/ -v -k "not integration"
```

### Integration Tests (requires DB)

```bash
export DB_HOST=localhost DB_USER=your_user DB_PASSWORD=your_password DB_NAME=silpancheria_el_valle
cd /home/hp/Documentos/Programacion/Hackathones/Nacionaltech/CBB-NacionalTech/restaurante-chatbot
/tmp/rc_venv/bin/pytest tests/test_integration.py -v
```

## Troubleshooting

### Database Connection Issues

1. Verify MySQL is running:
   ```bash
   mysql -h localhost -u your_user -p
   ```

2. Check that the database exists:
   ```sql
   SHOW DATABASES LIKE 'silpancheria_el_valle';
   ```

3. Verify tables are created:
   ```sql
   USE silpancheria_el_valle;
   SHOW TABLES;
   ```

### LLM Service Issues

If the LLM service is unavailable, the API will automatically use fallback summaries that contain "automático" and all the numerical data. This is by design (Requirement RNF-01).

### Port Already in Use

If port 8000 is busy:
```bash
# Find the process
lsof -i :8000

# Kill it
kill -9 <PID>

# Or use a different port
uvicorn main:app --port 8001
```

## Test Status

✅ **44/44 unit and property tests passing**
- 7 tests: demand_forecast
- 11 tests: stock_advisor  
- 7 tests: schemas
- 11 tests: llm_summary
- 2 tests: demand_forecast properties
- 4 tests: stock_advisor properties
- 2 tests: llm_summary properties

⏳ **Integration tests** require database configuration

## Project Structure

```
restaurante-chatbot/
├── main.py                 # FastAPI app entry point
├── start_server.sh         # Server startup script
├── core/
│   └── config.py          # Environment configuration
├── db/
│   ├── mysql.py           # Database connection pool
│   └── ddl/
│       └── Silpancheria_DDL.sql
├── schemas/
│   └── forecast.py        # Pydantic models
├── services/
│   ├── demand_forecast.py # Prediction service
│   ├── stock_advisor.py   # Stock calculation service
│   └── llm_summary.py     # LLM integration service
├── routers/
│   └── forecast.py        # API endpoints
└── tests/
    ├── test_demand_forecast.py
    ├── test_stock_advisor.py
    ├── test_schemas.py
    ├── test_llm_summary.py
    ├── test_demand_forecast_properties.py
    ├── test_stock_advisor_properties.py
    ├── test_llm_summary_properties.py
    └── test_integration.py
```
