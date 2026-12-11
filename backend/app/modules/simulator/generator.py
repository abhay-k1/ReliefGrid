import random
from typing import Any

from app.core.domain import GeoPoint, NeedUrgency
from app.modules.optimization.solver import SimNeed, SimResource

SAMPLE_MESSAGES = {
    "rescue": [
        "paani bahut badh gaya hai, {n} log chhat par, 2 bacche",
        "छतावर {n} लोक अडकले आहेत, बोट हवी आहे",
        "Water rising fast near bridge, {n} people stranded on roof",
    ],
    "medical": [
        "Elderly patient needs insulin and medical help, {n} people",
        "दवा और डॉक्टर की तुरंत जरूरत है, {n} लोग घायल",
    ],
    "food_water": [
        "Drinking water and food packets needed for {n} people",
        "पिण्याच्या पाण्याची तातडीची गरज आहे, {n} कुटुंबे",
    ],
}


def generate_synthetic_scenario(seed: int = 42) -> dict[str, Any]:
    """Generate a reproducible flood scenario with blackout zones, noise, and resources (Section 6)."""
    rng = random.Random(seed)
    zones = [
        {"code": "NGP-AMB", "name": "Ambazari Basin, Nagpur", "risk": 0.88, "blackout": False, "lat": 21.1325, "lng": 79.0432},
        {"code": "CHD-IRA", "name": "Irai River Ward, Chandrapur", "risk": 0.92, "blackout": True, "lat": 19.9615, "lng": 79.2961},
        {"code": "NGP-KMP", "name": "Kamptee Kanhan Bank, Nagpur", "risk": 0.81, "blackout": False, "lat": 21.2233, "lng": 79.1903},
        {"code": "GAD-GAD", "name": "Wainganga Ward, Gadchiroli", "risk": 0.79, "blackout": True, "lat": 20.1809, "lng": 80.0048},
    ]
    closed_zones = {"CHD-IRA", "NGP-AMB"}

    resources = [
        SimResource("RES-BOAT-1", "WH-NGP", "boat", "boat", 20, GeoPoint(lat=21.1458, lng=79.0882), stock_units=250),
        SimResource("RES-BOAT-2", "WH-CHD", "boat", "boat", 18, GeoPoint(lat=19.9700, lng=79.2900), stock_units=220),
        SimResource("RES-TRUCK-1", "WH-NGP", "truck", "driver", 30, GeoPoint(lat=21.1458, lng=79.0882), stock_units=400),
        SimResource("RES-VAN-1", "WH-WRD", "van", "medic", 15, GeoPoint(lat=20.7453, lng=78.6022), stock_units=180),
    ]

    needs: list[SimNeed] = []
    reports: list[dict[str, Any]] = []
    observed_counts: dict[str, int] = {z["code"]: 0 for z in zones}

    for i in range(18):
        z = zones[i % len(zones)]
        need_type = rng.choice(["rescue", "medical", "food_water"])
        urgency = (
            NeedUrgency.CRITICAL
            if need_type == "rescue" and rng.random() < 0.7
            else rng.choice([NeedUrgency.HIGH, NeedUrgency.MEDIUM])
        )
        headcount = rng.randint(3, 16)
        loc = GeoPoint(
            lat=round(z["lat"] + rng.uniform(-0.008, 0.008), 5),
            lng=round(z["lng"] + rng.uniform(-0.008, 0.008), 5),
        )
        arrival = round(rng.uniform(0.0, 50.0), 1)
        skill = "boat" if (z["code"] in closed_zones or need_type == "rescue") else "driver"
        needs.append(
            SimNeed(
                id=f"NEED-{i+1:03d}",
                zone_code=z["code"],
                need_type=need_type,
                headcount=headcount,
                urgency=urgency,
                location=loc,
                arrival_min=arrival,
                is_true_need=True,
                required_skill=skill,
            )
        )
        if not z["blackout"]:
            observed_counts[z["code"]] += rng.randint(1, 3)
            msg = rng.choice(SAMPLE_MESSAGES[need_type]).format(n=headcount)
            reports.append({"zone_code": z["code"], "text": msg, "is_duplicate": False, "is_false": False})

    # Inject 4 false/rumour/injection reports for baseline vs ReliefGrid comparison
    for j in range(4):
        z = zones[0]
        needs.append(
            SimNeed(
                id=f"NOISE-{j+1:03d}",
                zone_code=z["code"],
                need_type="rescue",
                headcount=10,
                urgency=NeedUrgency.CRITICAL,
                location=GeoPoint(lat=z["lat"], lng=z["lng"]),
                arrival_min=round(rng.uniform(1.0, 20.0), 1),
                is_true_need=False,
                required_skill="boat",
            )
        )

    return {
        "seed": seed,
        "zones": zones,
        "closed_zones": closed_zones,
        "resources": resources,
        "needs": needs,
        "reports": reports,
        "observed_counts": observed_counts,
    }
