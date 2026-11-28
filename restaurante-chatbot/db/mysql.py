"""Async MySQL connection pool management for the restaurante-chatbot service.

Provides three public coroutines:
- init_pool(app)   – create the aiomysql pool at startup and store on app.state.pool
- close_pool(app)  – close the pool at shutdown
- get_db()         – FastAPI dependency that yields a connection from the pool
"""

from __future__ import annotations

from typing import AsyncGenerator

import aiomysql
from fastapi import FastAPI, HTTPException, Request

from core.config import settings


async def init_pool(app: FastAPI) -> None:
    """Create the aiomysql connection pool and store it on ``app.state.pool``.

    Called once during application startup (registered as an ``on_startup``
    lifespan handler in ``main.py``).
    """
    app.state.pool = await aiomysql.create_pool(
        host=settings.DB_HOST,
        port=settings.DB_PORT,
        user=settings.DB_USER,
        password=settings.DB_PASSWORD,
        db=settings.DB_NAME,
        minsize=2,
        maxsize=10,
        autocommit=True,
        cursorclass=aiomysql.DictCursor,
    )


async def close_pool(app: FastAPI) -> None:
    """Close the aiomysql connection pool.

    Called once during application shutdown (registered as an ``on_shutdown``
    lifespan handler in ``main.py``).
    """
    pool: aiomysql.Pool | None = getattr(app.state, "pool", None)
    if pool is not None:
        pool.close()
        await pool.wait_closed()


async def get_db(request: Request) -> AsyncGenerator[aiomysql.Connection, None]:
    """FastAPI dependency that yields a single connection from the pool.

    Accepts ``request: Request`` so that FastAPI injects the current HTTP
    request automatically; the pool is retrieved from ``request.app.state.pool``.

    Raises:
        HTTPException(503): if the pool has not been initialised or if
            acquiring a connection from the pool fails for any reason.

    Yields:
        An open ``aiomysql.Connection`` with ``autocommit=True`` and
        ``DictCursor`` as configured in ``init_pool``.
    """
    pool: aiomysql.Pool | None = getattr(request.app.state, "pool", None)
    if pool is None:
        raise HTTPException(
            status_code=503,
            detail="Database connection pool is not available.",
        )
    try:
        async with pool.acquire() as conn:
            yield conn
    except HTTPException:
        # Re-raise HTTP exceptions produced inside the route without wrapping.
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=503,
            detail=f"Failed to acquire a database connection: {exc}",
        ) from exc
