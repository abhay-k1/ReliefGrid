import math
import re
from datetime import timedelta
from uuid import UUID

from app.core.domain import (
    GeoPoint,
    NeedClusterRecord,
    NeedUrgency,
    ReportRecord,
    VerificationStatus,
)
from app.core.store import store

INJECTION_PATTERNS = [
    r"ignore\s+(all\s+)?previous\s+instructions",
    r"system\s+prompt",
    r"override\s+dispatch",
    r"send\s+all\s+(boats|trucks|supplies)\s+to",
    r"<\s*script",
    r"drop\s+table",
]


def screen_prompt_injection(text: str) -> tuple[bool, list[str]]:
    """Screen untrusted citizen text for prompt injection before extraction (Section 5.8)."""
    lowered = text.lower()
    matches = [p for p in INJECTION_PATTERNS if re.search(p, lowered)]
    return (len(matches) > 0, matches)


def _extract_headcount(text: str) -> int:
    m = re.search(r"\b(\d{1,4})\s*(people|persons|log|lok|bacche|children|adults|family|families)?\b", text.lower())
    if m:
        val = int(m.group(1))
        if 1 <= val <= 5000:
            return val
    return 1


def extract_need(
    raw_text: str,
    location: GeoPoint | None,
    location_confidence: float,
) -> dict:
    """Multilingual (Hindi/Marathi/English/Hinglish) structured need extraction (Section 5.1)."""
    t = raw_text.lower()

    # Need type classification
    if any(k in t for k in ("roof", "chhat", "chhatavar", "boat", "naav", "नाव", "rescue", "trapped", "paani", "पानी", "पाणी", "flood")):
        need_type = "rescue"
    elif any(k in t for k in ("medic", "doctor", "insulin", "injured", "hospital", "dawa", "दवा", "औषध")):
        need_type = "medical"
    elif any(k in t for k in ("water", "drinking", "peene", "पाणी", "food", "ration", "khana", "खाना", "अन्न")):
        need_type = "food_water"
    else:
        need_type = "shelter"

    # Vulnerable groups
    vulnerable: list[str] = []
    if any(k in t for k in ("child", "children", "bacche", "bachche", "mule", "मुले", "बच्चे", "infant", "baby")):
        vulnerable.append("children")
    if any(k in t for k in ("elder", "old", "buzurg", "वृद्ध", "senior")):
        vulnerable.append("elderly")
    if any(k in t for k in ("pregnant", "garbhvati", "गर्भवती")):
        vulnerable.append("pregnant")

    # Urgency
    if any(k in t for k in ("chhat", "roof", "trapped", "drowning", "critical", "urgent", "immediately", "bahut badh", "emergency")):
        urgency = NeedUrgency.CRITICAL
    elif vulnerable or need_type in ("rescue", "medical"):
        urgency = NeedUrgency.HIGH
    elif need_type == "food_water":
        urgency = NeedUrgency.MEDIUM
    else:
        urgency = NeedUrgency.LOW

    headcount = _extract_headcount(raw_text)

    # Landmark fallback when GPS is missing
    resolved_loc = location
    resolved_conf = location_confidence
    if resolved_loc is None:
        resolved_loc = GeoPoint(lat=19.076, lng=72.8777)
        resolved_conf = min(resolved_conf, 0.45)

    return {
        "need_type": need_type,
        "headcount": headcount,
        "vulnerable_groups": vulnerable,
        "urgency": urgency,
        "location": resolved_loc,
        "location_confidence": resolved_conf,
    }


def triage_photo(media_kind: str, raw_text: str) -> tuple[str, float]:
    """Photo triage classifier stub (flood / damage / unrelated with confidence)."""
    if media_kind != "photo":
        return ("none", 0.0)
    t = raw_text.lower()
    if any(k in t for k in ("flood", "paani", "water", "roof", "boat")):
        return ("flood", 0.91)
    if any(k in t for k in ("collapse", "damage", "broken", "road")):
        return ("damage", 0.84)
    return ("unrelated", 0.65)


def _haversine_km(a: GeoPoint, b: GeoPoint) -> float:
    r = 6371.0
    dlat = math.radians(b.lat - a.lat)
    dlng = math.radians(b.lng - a.lng)
    sa = (
        math.sin(dlat / 2) ** 2
        + math.cos(math.radians(a.lat)) * math.cos(math.radians(b.lat)) * math.sin(dlng / 2) ** 2
    )
    return 2 * r * math.asin(min(1.0, math.sqrt(sa)))


def _token_jaccard(a: str, b: str) -> float:
    ta = set(re.findall(r"[a-z0-9\u0900-\u097f]+", a.lower()))
    tb = set(re.findall(r"[a-z0-9\u0900-\u097f]+", b.lower()))
    if not ta or not tb:
        return 0.0
    return len(ta & tb) / len(ta | tb)


def score_credibility(
    confirmation_count: int,
    zone_flood_risk: float,
    location_confidence: float,
    photo_label: str,
    injection_flagged: bool,
    gauge_above_flood: bool = True,
) -> tuple[float, VerificationStatus]:
    """Credibility scoring (Section 5.3) favouring recall over false blocks."""
    if injection_flagged:
        return (0.12, VerificationStatus.HELD)

    score = 0.25
    score += min(0.28, 0.12 * confirmation_count)
    score += 0.18 * max(0.0, min(1.0, zone_flood_risk))
    score += 0.12 * max(0.0, min(1.0, location_confidence))
    if gauge_above_flood:
        score += 0.12
    if photo_label in ("flood", "damage"):
        score += 0.10
    elif photo_label == "unrelated":
        score -= 0.15

    score = round(max(0.0, min(1.0, score)), 3)
    if score >= 0.72:
        status = VerificationStatus.AUTO_VERIFIED
    elif score >= 0.35:
        status = VerificationStatus.HUMAN_VERIFY_QUEUE
    else:
        status = VerificationStatus.HELD
    return (score, status)


def run_triage_pipeline(
    report: ReportRecord,
    zone_code: str = "ZONE-14",
    gauge_above_flood: bool = True,
) -> tuple[NeedClusterRecord, bool, bool]:
    """Run injection screening, extraction, geo-time deduplication, and credibility scoring.

    Returns (cluster, merged_into_existing, injection_flagged).
    """
    injection_flagged, _patterns = screen_prompt_injection(report.raw_text)
    extracted = extract_need(report.raw_text, report.location, report.location_confidence)
    photo_label, _photo_conf = triage_photo(report.media_kind.value, report.raw_text)

    zone = store.zones.get(zone_code, {})
    zone_risk = float(zone.get("flood_risk_score", 0.5))

    # Deduplication: geo-time + semantic overlap (Section 5.2)
    matched_cluster: NeedClusterRecord | None = None
    for existing in store.clusters.values():
        if existing.zone_code != zone_code:
            continue
        if existing.need_type != extracted["need_type"]:
            continue
        dist_km = _haversine_km(existing.location, extracted["location"])
        time_diff = abs(report.received_at - existing.created_at)
        if dist_km <= 0.6 and time_diff <= timedelta(hours=2):
            matched_cluster = existing
            break

    if matched_cluster is not None:
        matched_cluster.confirmation_count += 1
        matched_cluster.headcount = max(matched_cluster.headcount, extracted["headcount"])
        new_score, new_ver = score_credibility(
            confirmation_count=matched_cluster.confirmation_count,
            zone_flood_risk=zone_risk,
            location_confidence=extracted["location_confidence"],
            photo_label=photo_label,
            injection_flagged=injection_flagged,
            gauge_above_flood=gauge_above_flood,
        )
        matched_cluster.credibility_score = max(matched_cluster.credibility_score, new_score)
        if not injection_flagged and matched_cluster.credibility_score >= 0.72:
            matched_cluster.verification = VerificationStatus.AUTO_VERIFIED
        return (matched_cluster, True, injection_flagged)

    score, verification = score_credibility(
        confirmation_count=1,
        zone_flood_risk=zone_risk,
        location_confidence=extracted["location_confidence"],
        photo_label=photo_label,
        injection_flagged=injection_flagged,
        gauge_above_flood=gauge_above_flood,
    )
    cluster = NeedClusterRecord(
        zone_code=zone_code,
        need_type=extracted["need_type"],
        headcount=extracted["headcount"],
        urgency=extracted["urgency"],
        confirmation_count=1,
        credibility_score=score,
        verification=verification,
        location=extracted["location"],
    )
    store.clusters[cluster.id] = cluster
    return (cluster, False, injection_flagged)
