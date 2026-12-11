from datetime import datetime, timezone
from enum import Enum
from typing import Any
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.core.domain import GeoPoint
from app.core.security import UserRole, require_roles
from app.core.store import store

router = APIRouter(prefix="/sentinel", tags=["12. ReliefGrid Sentinel (Geo-Broadcast)"])


class AlertSeverity(str, Enum):
    ADVISORY = "advisory"
    WARNING = "warning"
    EMERGENCY = "emergency"


class AlertStatus(str, Enum):
    DRAFT = "draft"
    PUBLISHED = "published"
    CANCELLED = "cancelled"


class SentinelAlertCreate(BaseModel):
    title: str = Field(..., min_length=3, max_length=160)
    zone_code: str = Field(..., min_length=2, max_length=40)
    center: GeoPoint
    radius_km: float = Field(..., gt=0.1, le=200.0)
    severity: AlertSeverity = AlertSeverity.WARNING
    message_en: str = Field(..., min_length=5, max_length=600)
    message_hi: str | None = None
    message_mr: str | None = None
    channels: list[str] = Field(default_factory=lambda: ["pwa", "sms", "simulated_cell_broadcast"])


@router.get("/alerts")
def list_alerts(
    _role: UserRole = Depends(require_roles(UserRole.COORDINATOR, UserRole.ADMIN)),
) -> list[dict[str, Any]]:
    return list(store.sentinel_alerts.values())


@router.post("/alerts", status_code=status.HTTP_201_CREATED)
def create_alert_draft(
    payload: SentinelAlertCreate,
    role: UserRole = Depends(require_roles(UserRole.COORDINATOR, UserRole.ADMIN)),
) -> dict[str, Any]:
    """Create a geo-targeted emergency alert draft (requires coordinator approval to publish)."""
    alert_id = uuid4()
    record: dict[str, Any] = {
        "id": str(alert_id),
        "title": payload.title,
        "zone_code": payload.zone_code,
        "center": payload.center.model_dump(),
        "radius_km": payload.radius_km,
        "severity": payload.severity.value,
        "messages": {
            "en": payload.message_en,
            "hi": payload.message_hi,
            "mr": payload.message_mr,
        },
        "channels": payload.channels,
        "status": AlertStatus.DRAFT.value,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "published_at": None,
        "channel_status": {ch: "pending_approval" for ch in payload.channels},
        "cell_broadcast_notice": "SIMULATED — Real Cell Broadcast requires authorized telecom/NDMA integration.",
    }
    store.sentinel_alerts[alert_id] = record
    store.log_audit(
        actor_role=role.value,
        module="sentinel",
        action="alert_drafted",
        entity_type="sentinel_alert",
        entity_id=str(alert_id),
        payload={"zone_code": payload.zone_code, "severity": payload.severity.value},
    )
    return record


@router.post("/alerts/{alert_id}/publish")
def publish_alert(
    alert_id: UUID,
    role: UserRole = Depends(require_roles(UserRole.COORDINATOR, UserRole.ADMIN)),
) -> dict[str, Any]:
    record = store.sentinel_alerts.get(alert_id)
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Alert not found.")
    if record["status"] == AlertStatus.CANCELLED.value:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Cancelled alert cannot be published.")

    record["status"] = AlertStatus.PUBLISHED.value
    record["published_at"] = datetime.now(timezone.utc).isoformat()
    record["channel_status"] = {
        ch: ("simulated_prototype_only" if ch == "simulated_cell_broadcast" else "queued_for_delivery")
        for ch in record["channels"]
    }
    store.log_audit(
        actor_role=role.value,
        module="sentinel",
        action="alert_published",
        entity_type="sentinel_alert",
        entity_id=str(alert_id),
        payload={"channels": record["channels"]},
    )
    return record


@router.post("/alerts/{alert_id}/cancel")
def cancel_alert(
    alert_id: UUID,
    role: UserRole = Depends(require_roles(UserRole.COORDINATOR, UserRole.ADMIN)),
) -> dict[str, Any]:
    record = store.sentinel_alerts.get(alert_id)
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Alert not found.")
    record["status"] = AlertStatus.CANCELLED.value
    store.log_audit(
        actor_role=role.value,
        module="sentinel",
        action="alert_cancelled",
        entity_type="sentinel_alert",
        entity_id=str(alert_id),
        payload={},
    )
    return record
