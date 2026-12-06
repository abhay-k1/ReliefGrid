from typing import Any

from app.modules.command_center.silent_zones import detect_silent_zones
from app.modules.optimization.solver import solve_dispatch
from app.modules.simulator.generator import generate_synthetic_scenario


def run_three_strategy_comparison(seed: int = 42) -> dict[str, Any]:
    """Replay one seeded flood scenario under FCFS, Greedy, and ReliefGrid (Section 9)."""
    scenario = generate_synthetic_scenario(seed=seed)
    all_needs = scenario["needs"]
    resources = scenario["resources"]
    closed_zones = scenario["closed_zones"]
    observed = scenario["observed_counts"]

    # Baselines A & B only see reported (non-blackout) needs + false noise
    blackout_codes = {z["code"] for z in scenario["zones"] if z["blackout"]}
    reported_plus_noise = [n for n in all_needs if n.zone_code not in blackout_codes]

    fcfs_res = solve_dispatch(reported_plus_noise, resources, closed_zones, strategy="fcfs")
    greedy_res = solve_dispatch(reported_plus_noise, resources, closed_zones, strategy="greedy")

    # ReliefGrid filters out false noise via credibility scoring and scouts blackout zones
    zone_map = {
        z["code"]: {
            "name": z["name"],
            "population_estimate": 3500,
            "flood_risk_score": z["risk"],
            "expected_reports_per_hour": 6.0,
        }
        for z in scenario["zones"]
    }
    scout_flags = detect_silent_zones(zone_map, observed, s_threshold=0.05, risk_threshold=0.70)
    detected_codes = {f["zone_code"] for f in scout_flags}

    reliefgrid_needs = [
        n
        for n in all_needs
        if n.is_true_need and (n.zone_code not in blackout_codes or n.zone_code in detected_codes)
    ]
    rg_res = solve_dispatch(reliefgrid_needs, resources, closed_zones, strategy="reliefgrid")

    for res in (fcfs_res, greedy_res, rg_res):
        res.pop("assignments", None)

    return {
        "seed": seed,
        "blackout_zones_actual": sorted(blackout_codes),
        "blackout_zones_detected": sorted(detected_codes),
        "results": {
            "fcfs": fcfs_res,
            "greedy": greedy_res,
            "reliefgrid": rg_res,
        },
        "caveat": "Results come from synthetic scenarios and public assumptions, not a real deployment.",
    }
