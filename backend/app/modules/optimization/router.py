from fastapi import APIRouter, Depends
from pydantic import BaseModel

from app.core.domain import TaskRecord, VerificationStatus
from app.core.security import UserRole, require_roles
from app.core.store import store

router = APIRouter(prefix="/optimization", tags=["4. Optimization Service"])


class RoadStatusUpdate(BaseModel):
    segment_id: str
    is_closed: bool


@router.post("/roads")
def update_road_status(
    payload: RoadStatusUpdate,
    role: UserRole = Depends(require_roles(UserRole.COORDINATOR, UserRole.ADMIN)),
) -> dict:
    if payload.is_closed:
        store.closed_roads.add(payload.segment_id)
    else:
        store.closed_roads.discard(payload.segment_id)
    store.log_audit(
        actor_role=role.value,
        module="optimization",
        action="road_status_updated",
        entity_type="road_segment",
        entity_id=payload.segment_id,
        payload={"is_closed": payload.is_closed},
    )
    return {"closed_roads": sorted(store.closed_roads)}


@router.post("/plan", response_model=list[TaskRecord])
def generate_dispatch_plan(
    role: UserRole = Depends(
        require_roles(UserRole.NGO_MANAGER, UserRole.COORDINATOR, UserRole.ADMIN)
    ),
) -> list[TaskRecord]:
    """Module 1 contract stub: proposes tasks for verified clusters (OR-Tools solver in Module 2)."""
    verified = [
        c for c in store.clusters.values() if c.verification == VerificationStatus.AUTO_VERIFIED
    ]
    warehouses = list(store.warehouses.values())
    default_wh_id = warehouses[0].id if warehouses else None

    created: list[TaskRecord] = []
    for cluster in verified:
        task = TaskRecord(cluster_id=cluster.id, warehouse_id=default_wh_id)
        store.tasks[task.id] = task
        created.append(task)

    store.log_audit(
        actor_role=role.value,
        module="optimization",
        action="plan_generated",
        entity_type="dispatch_plan",
        entity_id="latest",
        payload={"proposed_tasks": len(created), "closed_roads": len(store.closed_roads)},
    )
    return created
