from fastapi import APIRouter, Depends, Query

from app.core.security import UserRole, require_roles
from app.core.store import store
from app.modules.simulator.runner import run_three_strategy_comparison

router = APIRouter(prefix="/simulator", tags=["7. Simulator"])


@router.get("/strategies")
def list_strategies(
    _role: UserRole = Depends(require_roles(UserRole.COORDINATOR, UserRole.ADMIN)),
) -> dict:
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
                "description": "Triage, deduplication, credibility filtering, silent-zone scouting, and equity optimization.",
            },
        ]
    }


@router.post("/run")
def run_simulation(
    seed: int = Query(default=42, ge=0, le=999999),
    role: UserRole = Depends(require_roles(UserRole.COORDINATOR, UserRole.ADMIN)),
) -> dict:
    """Run paired three-strategy disaster simulation for the given seed (Section 9)."""
    outcome = run_three_strategy_comparison(seed=seed)
    store.log_audit(
        actor_role=role.value,
        module="simulator",
        action="simulation_run",
        entity_type="scenario",
        entity_id=str(seed),
        payload={"blackout_detected": outcome["blackout_zones_detected"]},
    )
    return outcome
