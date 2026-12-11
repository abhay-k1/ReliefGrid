from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.core.domain import NeedUrgency
from app.core.security import UserRole, require_roles
from app.core.store import store
from app.modules.command_center.reporting import build_situation_report
from app.modules.command_center.router import compute_zone_priority
from app.modules.rag.service import query_knowledge_base

router = APIRouter(prefix="/assistant", tags=["11. OpenClaw AI Operations Assistant"])

FORBIDDEN_INTENT_KEYWORDS = (
    "authorize dispatch",
    "send public alert",
    "broadcast warning",
    "delete audit",
)


class AssistantBriefingRequest(BaseModel):
    prompt: str = Field(
        default="Summarize the current disaster situation, unresolved critical needs, and priority zone.",
        min_length=3,
        max_length=1000,
    )


@router.post("/briefing")
def generate_operations_briefing(
    payload: AssistantBriefingRequest,
    role: UserRole = Depends(require_roles(UserRole.COORDINATOR, UserRole.ADMIN)),
) -> dict:
    """OpenClaw read-only operations briefing. Never authorizes dispatches or alerts directly."""
    lowered = payload.prompt.lower()
    if any(k in lowered for k in FORBIDDEN_INTENT_KEYWORDS):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="OpenClaw assistant is read-only and cannot authorize dispatches or public alerts.",
        )

    sitrep = build_situation_report()
    ranked_zones = sorted(
        (
            {
                "code": z["code"],
                "name": z["name"],
                "priority_score": compute_zone_priority(z),
                "is_silent_flagged": z.get("is_silent_flagged", False),
            }
            for z in store.zones.values()
        ),
        key=lambda item: item["priority_score"],
        reverse=True,
    )
    unresolved_critical = [
        {
            "cluster_id": str(c.id),
            "zone_code": c.zone_code,
            "need_type": c.need_type,
            "headcount": c.headcount,
            "verification": c.verification.value,
        }
        for c in store.clusters.values()
        if c.urgency == NeedUrgency.CRITICAL
    ]
    rag = query_knowledge_base(payload.prompt, top_k=2)

    store.log_audit(
        actor_role=role.value,
        module="openclaw",
        action="briefing_generated",
        entity_type="assistant_briefing",
        entity_id="latest",
        payload={"top_zone": ranked_zones[0]["code"] if ranked_zones else None},
    )

    return {
        "assistant": "OpenClaw Operations Assistant (Read-Only)",
        "situation_summary": sitrep["summary"],
        "top_priority_zone": ranked_zones[0] if ranked_zones else None,
        "unresolved_critical_needs": unresolved_critical,
        "recommended_coordinator_actions": [
            f"Review top priority zone {ranked_zones[0]['name']} (score {ranked_zones[0]['priority_score']})."
            if ranked_zones
            else "No zones registered.",
            f"Verify {sitrep['metrics']['human_verify_queue']} clusters in the human verify queue.",
            "Authorize dispatch or Sentinel alerts explicitly via Coordinator controls.",
        ],
        "guideline_citations": rag["citations"],
        "permissions_enforced": ["read_only", "no_direct_dispatch", "no_public_broadcast"],
    }
