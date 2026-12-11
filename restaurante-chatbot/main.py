"""FastAPI application entry point for the restaurante-chatbot service.

Startup / shutdown lifecycle:
  - init_pool(app)  — creates the asyncpg connection pool
  - close_pool(app) — closes the pool on shutdown

The forecast router is mounted at /api/v1.
"""

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from core.config import settings
from db.postgres import close_pool, init_pool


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

# CORS configuration
allowed_origins = [
    origin.strip()
    for origin in settings.CORS_ALLOWED_ORIGINS.split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.api_route("/health", methods=["GET", "HEAD"])
async def health() -> dict[str, str]:
    """Lightweight health check endpoint for frontend and monitoring."""
    return {"status": "ok"}


# Import router AFTER app creation to avoid circular imports
from routers.forecast import router as forecast_router

app.include_router(forecast_router, prefix="/api/v1", tags=["forecast"])
