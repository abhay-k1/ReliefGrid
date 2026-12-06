from fastapi import APIRouter, Depends

from app.core.security import UserRole, require_roles

router = APIRouter(prefix="/simulator", tags=["7. Simulator"])


@router.get("/strategies")
def list_strategies(
    _role: UserRole = Depends(require_roles(UserRole.COORDINATOR, UserRole.ADMIN)),
) -> dict:
    """Module 1 contract stub: three dispatch strategies evaluated in Module 3."""
    return {
        "strategies": [
            {
                "id": "fcfs",
                "name": "Baseline A: First-come-first-served",
                "description": "Needs handled in arrival order by nearest free volunteer.",
            },
            {
                "id": "greedy",
                "name": "Baseline B: Greedy nearest-supply",
                "description": "Needs ranked by urgency, matched to closest stock without global optimization.",
            },
            {
                "id": "reliefgrid",
                "name": "ReliefGrid",
                "description": "Triage, deduplication, credibility filtering, silent-zone scouting, and OR-Tools optimization.",
            },
        ]
    }
