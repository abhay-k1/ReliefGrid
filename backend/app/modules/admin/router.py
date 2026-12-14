from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.core.domain import AuditEventRecord
from app.core.security import (
    ROLE_DEFINITIONS,
    AuthenticatedUser,
    UserRole,
    get_current_user,
    hash_password,
    require_roles,
)
from app.core.store import UserRecord, store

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


class AdminUserSummary(BaseModel):
    id: UUID
    email: str
    full_name: str
    role: UserRole
    is_active: bool


class AdminUserCreate(BaseModel):
    email: str = Field(..., min_length=3, max_length=200)
    full_name: str = Field(..., min_length=2, max_length=200)
    password: str = Field(..., min_length=8, max_length=128)
    role: UserRole = UserRole.CITIZEN


class AdminUserUpdate(BaseModel):
    role: UserRole | None = None
    is_active: bool | None = None


def _require_admin_user(
    user: Annotated[AuthenticatedUser, Depends(get_current_user)],
) -> AuthenticatedUser:
    if user.role != UserRole.ADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Role '{user.role.value}' is not permitted for this action.",
        )
    return user


def _to_user_summary(record: UserRecord) -> AdminUserSummary:
    return AdminUserSummary(
        id=record.id,
        email=record.email,
        full_name=record.full_name,
        role=record.role,
        is_active=record.is_active,
    )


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


@router.get("/users", response_model=list[AdminUserSummary])
def list_users(
    _admin: Annotated[AuthenticatedUser, Depends(_require_admin_user)],
) -> list[AdminUserSummary]:
    """Admin-only: list all registered users without exposing password hashes."""
    return [_to_user_summary(u) for u in store.users.values()]


@router.post("/users", response_model=AdminUserSummary, status_code=status.HTTP_201_CREATED)
def create_user(
    payload: AdminUserCreate,
    admin: Annotated[AuthenticatedUser, Depends(_require_admin_user)],
) -> AdminUserSummary:
    """Admin-only: provision a user with any role."""
    email_norm = payload.email.strip().lower()
    if email_norm in store.users:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )
    record = UserRecord(
        email=email_norm,
        full_name=payload.full_name.strip(),
        role=payload.role,
        password_hash=hash_password(payload.password),
    )
    store.users[email_norm] = record
    store.log_audit(
        actor_role=admin.role.value,
        module="admin",
        action="user_created",
        entity_type="user",
        entity_id=str(record.id),
        payload={"email": email_norm, "role": record.role.value, "by": admin.email},
    )
    return _to_user_summary(record)


@router.patch("/users/{email}", response_model=AdminUserSummary)
def update_user(
    email: str,
    payload: AdminUserUpdate,
    admin: Annotated[AuthenticatedUser, Depends(_require_admin_user)],
) -> AdminUserSummary:
    """Admin-only: update a user's role or active status."""
    email_norm = email.strip().lower()
    record = store.users.get(email_norm)
    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found.",
        )
    if email_norm == admin.email.lower():
        if payload.is_active is False:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Administrators cannot suspend their own account.",
            )
        if payload.role is not None and payload.role != UserRole.ADMIN:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Administrators cannot demote their own role.",
            )

    changes: dict[str, object] = {}
    if payload.role is not None and payload.role != record.role:
        changes["role_from"] = record.role.value
        changes["role_to"] = payload.role.value
        record.role = payload.role
    if payload.is_active is not None and payload.is_active != record.is_active:
        changes["is_active"] = payload.is_active
        record.is_active = payload.is_active

    if changes:
        store.log_audit(
            actor_role=admin.role.value,
            module="admin",
            action="user_updated",
            entity_type="user",
            entity_id=str(record.id),
            payload={"email": email_norm, "by": admin.email, **changes},
        )
    return _to_user_summary(record)
