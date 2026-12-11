from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from app.core.domain import VerificationStatus
from app.core.security import UserRole, require_roles
from app.core.store import store
from app.modules.command_center.reporting import build_situation_report
from app.modules.command_center.silent_zones import detect_silent_zones

router = APIRouter(prefix="/command-center", tags=["6. Command Center API"])


class ZoneScoreInput(BaseModel):
    code: str
    name: str
    severity_score: float = Field(..., ge=0.0, le=100.0)
    vulnerable_pct: float = Field(default=10.0, ge=0.0, le=100.0)
    comms_pct: float = Field(default=50.0, ge=0.0, le=100.0)
    distance_km: float = Field(default=10.0, ge=0.0)
    silent_flagged: bool = False
    need_category: str = "Water"


def compute_zone_priority(z: dict) -> int:
    sev = float(z.get("severity_score", float(z.get("flood_risk_score", 0.5)) * 80))
    vuln = float(z.get("vulnerable_pct", 10.0))
    comms = float(z.get("comms_pct", 0.0 if z.get("is_silent_flagged") else 65.0))
    dist = float(z.get("distance_km", 10.0))
    silent_bonus = 8.0 if z.get("is_silent_flagged") or z.get("silent_flagged") else 0.0
    raw = 0.45 * sev + 0.25 * vuln + 0.20 * (100.0 - comms) - 0.10 * min(100.0, dist * 0.5) + silent_bonus
    return max(1, min(99, round(raw)))


@router.get("/priority-queue")
def get_priority_queue(
    _role: UserRole = Depends(require_roles(UserRole.COORDINATOR, UserRole.ADMIN)),
) -> dict:
    """Rank all zones using a transparent, inspectable rule and emit Recommended First Move."""
    ranked = []
    for z in store.zones.values():
        score = compute_zone_priority(z)
        ranked.append(
            {
                "code": z["code"],
                "name": z["name"],
                "priority_score": score,
                "flood_risk_score": z.get("flood_risk_score", 0.5),
                "is_silent_flagged": z.get("is_silent_flagged", False),
                "provenance": {
                    "weather": "DERIVED FROM WEATHER",
                    "distance": "COMPUTED",
                    "field": "OPERATOR-REPORTED",
                },
            }
        )
    ranked.sort(key=lambda item: item["priority_score"], reverse=True)
    top = ranked[0] if ranked else None
    return {
        "rule": "0.45*severity + 0.25*vulnerable_pct + 0.20*(100-comms_pct) - 0.10*min(100,0.5*distance_km) + silent_bonus",
        "recommended_first_move": {
            "zone_code": top["code"],
            "zone_name": top["name"],
            "priority_score": top["priority_score"],
            "headline": f"Send support to {top['name']} first.",
        }
        if top
        else None,
        "queue": ranked,
    }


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
