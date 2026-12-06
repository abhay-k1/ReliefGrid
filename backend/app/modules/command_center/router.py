from fastapi import APIRouter, Depends

from app.core.domain import VerificationStatus
from app.core.security import UserRole, require_roles
from app.core.store import store

router = APIRouter(prefix="/command-center", tags=["6. Command Center API"])


@router.get("/overview")
def get_command_center_overview(
    _role: UserRole = Depends(require_roles(UserRole.COORDINATOR, UserRole.ADMIN)),
) -> dict:
    """Live coordinator snapshot: zones, silent-zone flags, verify queue, and active tasks."""
    silent_zones = [z for z in store.zones.values() if z.get("is_silent_flagged")]
    verify_queue = [
        c
        for c in store.clusters.values()
        if c.verification == VerificationStatus.HUMAN_VERIFY_QUEUE
    ]
    return {
        "zones": list(store.zones.values()),
        "silent_zones_count": len(silent_zones),
        "verify_queue_count": len(verify_queue),
        "total_reports": len(store.reports),
        "total_tasks": len(store.tasks),
        "closed_roads": sorted(store.closed_roads),
    }
