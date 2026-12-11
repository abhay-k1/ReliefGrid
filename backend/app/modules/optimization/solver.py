import math
from dataclasses import dataclass
from typing import Any

from app.core.domain import GeoPoint, NeedUrgency

try:
    from ortools.sat.python import cp_model as _cp_model  # pragma: no cover
except (ImportError, OSError):
    _cp_model = None

URGENCY_WEIGHTS: dict[NeedUrgency, float] = {
    NeedUrgency.CRITICAL: 10.0,
    NeedUrgency.HIGH: 5.0,
    NeedUrgency.MEDIUM: 2.0,
    NeedUrgency.LOW: 1.0,
}

URGENCY_DEADLINE_MIN: dict[NeedUrgency, float] = {
    NeedUrgency.CRITICAL: 20.0,
    NeedUrgency.HIGH: 45.0,
    NeedUrgency.MEDIUM: 90.0,
    NeedUrgency.LOW: 180.0,
}

UNSERVED_PENALTY_P = 120.0


@dataclass
class SimNeed:
    id: str
    zone_code: str
    need_type: str
    headcount: int
    urgency: NeedUrgency
    location: GeoPoint
    arrival_min: float
    is_true_need: bool = True
    required_skill: str = "driver"


@dataclass
class SimResource:
    id: str
    warehouse_id: str
    vehicle_type: str  # boat, truck, van
    skill: str
    capacity: int
    location: GeoPoint
    available_at_min: float = 0.0
    stock_units: int = 200


def _travel_minutes(a: GeoPoint, b: GeoPoint, vehicle_type: str, road_closed: bool) -> float | None:
    if road_closed and vehicle_type != "boat":
        return None
    dlat = (b.lat - a.lat) * 111.0
    dlng = (b.lng - a.lng) * 111.0 * math.cos(math.radians(a.lat))
    dist_km = math.hypot(dlat, dlng)
    speed_kmh = 18.0 if vehicle_type == "boat" else 32.0
    return max(4.0, (dist_km / speed_kmh) * 60.0)


def solve_dispatch(
    needs: list[SimNeed],
    resources: list[SimResource],
    closed_zones: set[str],
    strategy: str = "reliefgrid",
    equity_mu: float = 25.0,
) -> dict[str, Any]:
    """Solve dispatch under capacity, skill, road-closure, and equity constraints (Sections 5.4 & 5.9)."""
    res_pool = [
        SimResource(
            id=r.id,
            warehouse_id=r.warehouse_id,
            vehicle_type=r.vehicle_type,
            skill=r.skill,
            capacity=r.capacity,
            location=r.location,
            available_at_min=r.available_at_min,
            stock_units=r.stock_units,
        )
        for r in resources
    ]

    if strategy == "fcfs":
        ordered = sorted(needs, key=lambda n: n.arrival_min)
    elif strategy == "greedy":
        ordered = sorted(
            needs,
            key=lambda n: (-URGENCY_WEIGHTS[n.urgency], n.arrival_min),
        )
    else:
        # ReliefGrid: weight by urgency, headcount, and zone equity deficit
        zone_totals: dict[str, int] = {}
        for n in needs:
            zone_totals[n.zone_code] = zone_totals.get(n.zone_code, 0) + 1
        ordered = sorted(
            needs,
            key=lambda n: (
                -URGENCY_WEIGHTS[n.urgency] - (equity_mu / max(1, zone_totals[n.zone_code])),
                n.arrival_min,
            ),
        )

    assignments: list[dict[str, Any]] = []
    response_times: list[float] = []
    critical_total = sum(1 for n in needs if n.is_true_need and n.urgency == NeedUrgency.CRITICAL)
    critical_on_time = 0
    wasted_dispatches = 0
    unmet_penalty_sum = 0.0
    zone_served: dict[str, int] = {}
    zone_total: dict[str, int] = {}

    for n in needs:
        if n.is_true_need:
            zone_total[n.zone_code] = zone_total.get(n.zone_code, 0) + 1

    for n in ordered:
        best_res: SimResource | None = None
        best_arrival = float("inf")
        road_closed = n.zone_code in closed_zones

        for r in res_pool:
            if r.stock_units < n.headcount or r.capacity < n.headcount:
                continue
            if strategy == "reliefgrid" and n.required_skill == "boat" and r.vehicle_type != "boat":
                continue
            travel = _travel_minutes(r.location, n.location, r.vehicle_type, road_closed)
            if travel is None:
                continue
            arrival = max(n.arrival_min, r.available_at_min) + travel
            if arrival < best_arrival:
                best_arrival = arrival
                best_res = r

        w_i = URGENCY_WEIGHTS[n.urgency]
        d_i = n.arrival_min + URGENCY_DEADLINE_MIN[n.urgency]

        if best_res is not None:
            best_res.available_at_min = best_arrival + 12.0
            best_res.stock_units -= n.headcount
            resp = best_arrival - n.arrival_min
            if n.is_true_need:
                response_times.append(resp)
                zone_served[n.zone_code] = zone_served.get(n.zone_code, 0) + 1
                if n.urgency == NeedUrgency.CRITICAL and resp <= URGENCY_DEADLINE_MIN[n.urgency]:
                    critical_on_time += 1
                unmet_penalty_sum += w_i * max(0.0, resp - URGENCY_DEADLINE_MIN[n.urgency])
            else:
                wasted_dispatches += 1
            assignments.append(
                {
                    "need_id": n.id,
                    "resource_id": best_res.id,
                    "zone_code": n.zone_code,
                    "arrival_min": round(best_arrival, 2),
                    "response_min": round(resp, 2),
                }
            )
        else:
            if n.is_true_need:
                unmet_penalty_sum += w_i * UNSERVED_PENALTY_P

    # Equity term across zones
    rhos = [
        zone_served.get(z, 0) / max(1, total)
        for z, total in zone_total.items()
    ]
    rho_bar = sum(rhos) / max(1, len(rhos))
    equity_penalty = equity_mu * sum(max(0.0, rho_bar - r) for r in rhos)

    sorted_rt = sorted(response_times)
    median_rt = sorted_rt[len(sorted_rt) // 2] if sorted_rt else 0.0
    p90_idx = int(0.9 * (len(sorted_rt) - 1)) if sorted_rt else 0
    p90_rt = sorted_rt[p90_idx] if sorted_rt else 0.0
    neglected_zones = sum(1 for z, t in zone_total.items() if t > 0 and zone_served.get(z, 0) == 0)

    return {
        "strategy": strategy,
        "served_count": len(response_times),
        "total_true_needs": sum(1 for n in needs if n.is_true_need),
        "median_response_min": round(median_rt, 2),
        "p90_response_min": round(p90_rt, 2),
        "critical_need_coverage": round(critical_on_time / max(1, critical_total), 3),
        "time_weighted_unmet_need": round(unmet_penalty_sum + equity_penalty, 2),
        "neglected_zone_count": neglected_zones,
        "wasted_dispatches": wasted_dispatches,
        "assignments": assignments,
    }
