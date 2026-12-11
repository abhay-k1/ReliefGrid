import hmac
from typing import Annotated, Any
from uuid import UUID

from fastapi import APIRouter, Depends, Header, HTTPException, status
from pydantic import BaseModel, Field

from app.core.config import settings
from app.core.domain import TaskStatus, utc_now
from app.core.security import UserRole, require_roles
from app.core.store import store

router = APIRouter(prefix="/webhooks/n8n", tags=["10. n8n Workflow Automation"])

N8N_WORKFLOW_NAMES = {
    "critical_need_notify",
    "volunteer_timeout_reassign",
    "delivery_confirmation_sync",
    "critical_escalation",
    "severe_weather_risk_review",
}


def verify_n8n_secret(
    x_n8n_secret: Annotated[str | None, Header(alias="X-N8N-Secret")] = None,
) -> str:
    if not x_n8n_secret or not hmac.compare_digest(x_n8n_secret, settings.n8n_webhook_secret):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid n8n webhook secret.",
        )
    return x_n8n_secret


class N8nTriggerPayload(BaseModel):
    workflow: str
    event_id: str = Field(..., min_length=1, max_length=120)
    task_id: UUID | None = None
    zone_code: str | None = None
    attempt: int = Field(default=1, ge=1, le=5)
    details: dict[str, Any] = Field(default_factory=dict)


@router.get("/executions")
def list_n8n_executions(
    _role: UserRole = Depends(require_roles(UserRole.COORDINATOR, UserRole.ADMIN)),
) -> list[dict[str, Any]]:
    """Return recorded n8n workflow webhook executions from the audit log."""
    return [
        e.model_dump()
        for e in store.audit_events
        if e.module == "n8n"
    ]


@router.post("/callback")
def handle_n8n_callback(
    payload: N8nTriggerPayload,
    _secret: str = Depends(verify_n8n_secret),
) -> dict[str, Any]:
    """Secured webhook endpoint called by n8n workflows for escalations & reassignments."""
    if payload.workflow not in N8N_WORKFLOW_NAMES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported workflow '{payload.workflow}'.",
        )

    action_taken = "logged"
    if payload.workflow in ("volunteer_timeout_reassign", "critical_escalation") and payload.task_id:
        task = store.tasks.get(payload.task_id)
        if not task:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found.")
        task.status = TaskStatus.ESCALATED
        action_taken = "task_escalated"
    elif payload.workflow == "delivery_confirmation_sync" and payload.task_id:
        task = store.tasks.get(payload.task_id)
        if not task:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found.")
        task.status = TaskStatus.CLOSED
        task.confirmed_at = utc_now()
        action_taken = "task_closed"

    event = store.log_audit(
        actor_role="n8n_automation",
        module="n8n",
        action=payload.workflow,
        entity_type="workflow_execution",
        entity_id=payload.event_id,
        payload={
            "attempt": payload.attempt,
            "action_taken": action_taken,
            "zone_code": payload.zone_code,
            "details": payload.details,
        },
    )
    return {
        "status": "processed",
        "execution_id": event.id,
        "workflow": payload.workflow,
        "action_taken": action_taken,
    }
