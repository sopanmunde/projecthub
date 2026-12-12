"""FastAPI application entrypoint."""

from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import SessionLocal, get_db, init_db
from app.routers import admin, auth, dashboard, groups, projects, workspace
from app.seed import seed_demo_data

settings = get_settings()


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Initialize tables and seed demo accounts when configured for local dev."""
    if settings.auto_init_db:
        try:
            init_db()
            if settings.auto_seed_demo:
                with SessionLocal() as db:
                    seed_demo_data(db)
        except Exception as exc:  # pragma: no cover - allow app import even before PG starts
            print(f"[startup] Skipping auto DB init: {exc}")
    yield


app = FastAPI(
    title="ProjectHub RBAC API",
    version="0.1.0",
    description="FastAPI + PostgreSQL RBAC backend for ProjectHub",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health", tags=["system"])
def health_check(db: Session = Depends(get_db)) -> dict[str, str]:
    """Verify FastAPI and PostgreSQL connectivity."""
    db.execute(text("SELECT 1"))
    return {"status": "ok", "database": "connected"}


app.include_router(auth.router, prefix="/api/v1")
app.include_router(admin.router, prefix="/api/v1")
app.include_router(groups.router, prefix="/api/v1")
app.include_router(projects.router, prefix="/api/v1")
app.include_router(dashboard.router, prefix="/api/v1")
app.include_router(workspace.router, prefix="/api/v1")
