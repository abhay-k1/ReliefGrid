from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.modules.admin.router import router as admin_router
from app.modules.command_center.router import router as command_center_router
from app.modules.dispatch.router import router as dispatch_router
from app.modules.intake.router import router as intake_router
from app.modules.optimization.router import router as optimization_router
from app.modules.resources.router import router as resources_router
from app.modules.simulator.router import router as simulator_router
from app.modules.triage.router import router as triage_router


def create_app() -> FastAPI:
    app = FastAPI(
        title=settings.app_name,
        version=settings.version,
        description="ReliefGrid modular monolith API (Module 1: Foundation & System Architecture)",
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.get("/health", tags=["Health"])
    def health() -> dict[str, str]:
        return {"status": "ok", "service": "reliefgrid-api", "version": settings.version}

    for router in (
        intake_router,
        triage_router,
        resources_router,
        optimization_router,
        dispatch_router,
        command_center_router,
        simulator_router,
        admin_router,
    ):
        app.include_router(router, prefix=settings.api_prefix)

    return app


app = create_app()
