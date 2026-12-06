from fastapi import APIRouter, Depends

from app.core.domain import VerificationStatus
from app.core.security import UserRole, require_roles
from app.core.store import store
from app.modules.command_center.reporting import build_situation_report
from app.modules.command_center.silent_zones import detect_silent_zones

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


@router.post("/silent-zones/scan")
def scan_silent_zones(
    role: UserRole = Depends(require_roles(UserRole.COORDINATOR, UserRole.ADMIN)),
) -> dict:
    """Run Poisson silent-zone detection across all monitored zones (Section 5.9)."""
    counts: dict[str, int] = {}
    for c in store.clusters.values():
        counts[c.zone_code] = counts.get(c.zone_code, 0) + c.confirmation_count
    flagged = detect_silent_zones(store.zones, counts)
    store.log_audit(
        actor_role=role.value,
        module="command_center",
        action="silent_zones_scanned",
        entity_type="zone",
        entity_id="all",
        payload={"flagged_count": len(flagged)},
    )
    return {"flagged_silent_zones": flagged}


@router.get("/situation-report")
def get_situation_report(
    _role: UserRole = Depends(require_roles(UserRole.COORDINATOR, UserRole.ADMIN)),
) -> dict:
    """Return grounded situation report computed from verified store counts (Section 5.7)."""
    return build_situation_report()
