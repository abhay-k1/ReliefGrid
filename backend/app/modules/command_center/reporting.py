from typing import Any

from app.core.domain import TaskStatus, VerificationStatus
from app.core.store import store


def build_situation_report() -> dict[str, Any]:
    """Compute situation report strictly from verified store figures (Section 5.7)."""
    clusters = list(store.clusters.values())
    tasks = list(store.tasks.values())

    verified = sum(1 for c in clusters if c.verification == VerificationStatus.AUTO_VERIFIED)
    verify_queue = sum(1 for c in clusters if c.verification == VerificationStatus.HUMAN_VERIFY_QUEUE)
    held = sum(1 for c in clusters if c.verification == VerificationStatus.HELD)
    closed_tasks = sum(1 for t in tasks if t.status == TaskStatus.CLOSED)
    escalated_tasks = sum(1 for t in tasks if t.status == TaskStatus.ESCALATED)
    silent_zones = [z["code"] for z in store.zones.values() if z.get("is_silent_flagged")]

    summary = (
        f"{len(store.reports)} raw reports ingested into {len(clusters)} clusters "
        f"({verified} auto-verified, {verify_queue} awaiting human verification, {held} held). "
        f"{len(tasks)} dispatch tasks created ({closed_tasks} closed, {escalated_tasks} escalated). "
        f"Silent-zone flags: {', '.join(silent_zones) if silent_zones else 'none'}."
    )

    return {
        "summary": summary,
        "metrics": {
            "raw_reports": len(store.reports),
            "clusters_total": len(clusters),
            "auto_verified": verified,
            "human_verify_queue": verify_queue,
            "held": held,
            "tasks_total": len(tasks),
            "tasks_closed": closed_tasks,
            "tasks_escalated": escalated_tasks,
            "silent_zones": silent_zones,
            "closed_roads": sorted(store.closed_roads),
        },
    }
