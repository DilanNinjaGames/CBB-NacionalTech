"""FastAPI application entry point for the restaurante-chatbot service.

Startup / shutdown lifecycle:
  - init_pool(app)  — creates the aiomysql connection pool
  - close_pool(app) — closes the pool on shutdown

The forecast router is mounted at /api/v1.
"""

from contextlib import asynccontextmanager

from fastapi import FastAPI

from db.mysql import close_pool, init_pool


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_pool(app)
    yield
    await close_pool(app)


app = FastAPI(
    title="Restaurante Chatbot — Forecast API",
    description=(
        "Weekday-based demand prediction and stock management "
        "for Silpanchería el Valle."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

# Import router AFTER app creation to avoid circular imports
from routers.forecast import router as forecast_router

app.include_router(forecast_router, prefix="/api/v1", tags=["forecast"])
