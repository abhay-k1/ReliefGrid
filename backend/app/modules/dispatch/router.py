from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel

from app.core.domain import TaskRecord, TaskStatus, utc_now
from app.core.security import UserRole, require_roles
from app.core.store import store

router = APIRouter(prefix="/dispatch", tags=["5. Dispatch Engine"])

ALLOWED_TRANSITIONS: dict[TaskStatus, set[TaskStatus]] = {
    TaskStatus.PROPOSED: {TaskStatus.NOTIFIED, TaskStatus.ESCALATED},
    TaskStatus.NOTIFIED: {TaskStatus.ACCEPTED, TaskStatus.DECLINED, TaskStatus.ESCALATED},
    TaskStatus.ACCEPTED: {TaskStatus.EN_ROUTE, TaskStatus.ESCALATED},
    TaskStatus.EN_ROUTE: {TaskStatus.DELIVERED, TaskStatus.ESCALATED},
    TaskStatus.DELIVERED: {TaskStatus.CLOSED},
    TaskStatus.DECLINED: {TaskStatus.PROPOSED, TaskStatus.ESCALATED},
    TaskStatus.ESCALATED: {TaskStatus.PROPOSED, TaskStatus.CLOSED},
    TaskStatus.CLOSED: set(),
}


class TaskTransition(BaseModel):
    status: TaskStatus


@router.get("/tasks", response_model=list[TaskRecord])
def list_tasks(
    _role: UserRole = Depends(
        require_roles(
            UserRole.VOLUNTEER, UserRole.NGO_MANAGER, UserRole.COORDINATOR, UserRole.ADMIN
        )
    ),
) -> list[TaskRecord]:
    return list(store.tasks.values())


@router.patch("/tasks/{task_id}/status", response_model=TaskRecord)
def transition_task(
    task_id: UUID,
    body: TaskTransition,
    role: UserRole = Depends(
        require_roles(
            UserRole.VOLUNTEER, UserRole.NGO_MANAGER, UserRole.COORDINATOR, UserRole.ADMIN
        )
    ),
) -> TaskRecord:
    task = store.tasks.get(task_id)
    if not task:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Task not found.")

    allowed = ALLOWED_TRANSITIONS.get(task.status, set())
    if body.status not in allowed:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Invalid transition {task.status.value} -> {body.status.value}.",
        )

    task.status = body.status
    if body.status in {TaskStatus.DELIVERED, TaskStatus.CLOSED}:
        task.confirmed_at = utc_now()

    store.log_audit(
        actor_role=role.value,
        module="dispatch",
        action="task_transitioned",
        entity_type="task",
        entity_id=str(task_id),
        payload={"status": body.status.value},
    )
    return task
