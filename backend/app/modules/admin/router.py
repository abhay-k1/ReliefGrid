from fastapi import APIRouter, Depends
from pydantic import BaseModel

from app.core.domain import AuditEventRecord
from app.core.security import ROLE_DEFINITIONS, UserRole, require_roles
from app.core.store import store

router = APIRouter(prefix="/admin", tags=["8. Admin & Audit"])

CORE_MODULES = [
    {"name": "Intake service", "stage": "1 Intake", "primary_data": ["Report", "Media"]},
    {"name": "Triage service", "stage": "2 AI triage", "primary_data": ["Need", "Cluster", "Score"]},
    {"name": "Resource registry", "stage": "Shared", "primary_data": ["Warehouse", "StockItem", "Vehicle", "Volunteer"]},
    {"name": "Optimization service", "stage": "3 Optimization", "primary_data": ["Plan", "Route", "RoadStatus"]},
    {"name": "Dispatch engine", "stage": "4 Dispatch", "primary_data": ["Task", "MessageLog"]},
    {"name": "Command center API", "stage": "Supervisory", "primary_data": ["Zone", "Gap", "Override"]},
    {"name": "Simulator", "stage": "Evaluation", "primary_data": ["Scenario", "Run", "Metric"]},
    {"name": "Admin and audit", "stage": "Governance", "primary_data": ["User", "Role", "AuditEvent"]},
]


class FeatureFlagUpdate(BaseModel):
    ai_extraction: bool | None = None
    use_optimizer: bool | None = None
    silent_zone_scouting: bool | None = None


@router.get("/architecture")
def get_architecture() -> dict:
    """Public Module 1 architecture & role specification endpoint."""
    return {
        "module": "Module 1 — Project Foundation & System Architecture",
        "roles": ROLE_DEFINITIONS,
        "core_modules": CORE_MODULES,
    }


@router.get("/feature-flags")
def get_feature_flags() -> dict[str, bool]:
    return dict(store.feature_flags)


@router.patch("/feature-flags")
def update_feature_flags(
    payload: FeatureFlagUpdate,
    role: UserRole = Depends(require_roles(UserRole.ADMIN)),
) -> dict[str, bool]:
    for k, v in payload.model_dump(exclude_none=True).items():
        store.feature_flags[k] = v
    store.log_audit(
        actor_role=role.value,
        module="admin",
        action="feature_flags_updated",
        entity_type="config",
        entity_id="feature_flags",
        payload=dict(store.feature_flags),
    )
    return dict(store.feature_flags)


@router.get("/metrics")
def get_observability_metrics() -> dict:
    """Lightweight observability snapshot (Section 8 / Module 3)."""
    return {
        "reports_total": len(store.reports),
        "clusters_total": len(store.clusters),
        "tasks_total": len(store.tasks),
        "audit_events_total": len(store.audit_events),
        "feature_flags": dict(store.feature_flags),
    }


@router.get("/audit-log", response_model=list[AuditEventRecord])
def get_audit_log(
    _role: UserRole = Depends(require_roles(UserRole.COORDINATOR, UserRole.ADMIN)),
) -> list[AuditEventRecord]:
    """Append-only decision and action log."""
    return list(store.audit_events)
