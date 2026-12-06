import math
from typing import Any


def poisson_tail_cdf(observed_n: int, expected_lambda: float) -> float:
    """Compute P(N <= n | lambda) under Poisson assumption (Section 5.9)."""
    if expected_lambda <= 0.0:
        return 1.0
    total = 0.0
    for k in range(max(0, observed_n) + 1):
        total += math.exp(-expected_lambda) * (expected_lambda**k) / math.factorial(k)
    return min(1.0, max(0.0, total))


def detect_silent_zones(
    zones: dict[str, dict[str, Any]],
    observed_counts: dict[str, int],
    s_threshold: float = 0.05,
    risk_threshold: float = 0.70,
    scout_budget: int = 3,
) -> list[dict[str, Any]]:
    """Flag high-risk zones with anomalously low reporting and emit scout tasks."""
    flagged: list[dict[str, Any]] = []
    for code, z in zones.items():
        pop = float(z.get("population_estimate", 1000))
        risk = float(z.get("flood_risk_score", 0.5))
        lam = float(z.get("expected_reports_per_hour", max(1.0, (pop / 1000.0) * risk * 3.0)))
        n = observed_counts.get(code, 0)
        s_z = poisson_tail_cdf(n, lam)
        is_silent = s_z < s_threshold and risk >= risk_threshold
        z["is_silent_flagged"] = is_silent
        if is_silent:
            flagged.append(
                {
                    "zone_code": code,
                    "zone_name": z.get("name", code),
                    "observed_reports": n,
                    "expected_lambda": round(lam, 2),
                    "poisson_tail_s": round(s_z, 5),
                    "flood_risk_score": risk,
                    "recommended_scout_action": "volunteer_ping" if n == 0 else "call_local",
                }
            )
    flagged.sort(key=lambda item: item["poisson_tail_s"])
    return flagged[:scout_budget]
