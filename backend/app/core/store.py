from typing import Any
from uuid import UUID

from app.core.domain import (
    AuditEventRecord,
    NeedClusterRecord,
    ReportRecord,
    TaskRecord,
    WarehouseRecord,
)


class InMemoryStore:
    """Shared data layer for Modules 1–3 (swap for PostGIS + Redis in production)."""

    def __init__(self) -> None:
        self.reset()

    def reset(self) -> None:
        self.reports: dict[UUID, ReportRecord] = {}
        self.clusters: dict[UUID, NeedClusterRecord] = {}
        self.warehouses: dict[UUID, WarehouseRecord] = {}
        self.stock: dict[UUID, dict[str, dict[str, Any]]] = {}
        self.tasks: dict[UUID, TaskRecord] = {}
        self.closed_roads: set[str] = set()
        self.feature_flags: dict[str, bool] = {
            "ai_extraction": True,
            "use_optimizer": True,
            "silent_zone_scouting": True,
        }
        self.zones: dict[str, dict[str, Any]] = {
            "NGP-AMB": {
                "code": "NGP-AMB",
                "name": "Ambazari Basin, Nagpur",
                "population_estimate": 48000,
                "flood_risk_score": 0.88,
                "expected_reports_per_hour": 8.0,
                "is_silent_flagged": False,
            },
            "CHD-IRA": {
                "code": "CHD-IRA",
                "name": "Irai River Ward, Chandrapur",
                "population_estimate": 36000,
                "flood_risk_score": 0.92,
                "expected_reports_per_hour": 6.5,
                "is_silent_flagged": True,
            },
            "NGP-KMP": {
                "code": "NGP-KMP",
                "name": "Kamptee Kanhan Bank, Nagpur",
                "population_estimate": 34000,
                "flood_risk_score": 0.81,
                "expected_reports_per_hour": 5.5,
                "is_silent_flagged": False,
            },
            "WRD-HGN": {
                "code": "WRD-HGN",
                "name": "Hinganghat, Wardha",
                "population_estimate": 29000,
                "flood_risk_score": 0.74,
                "expected_reports_per_hour": 5.0,
                "is_silent_flagged": False,
            },
        }
        self.audit_events: list[AuditEventRecord] = []

    def log_audit(
        self,
        actor_role: str,
        module: str,
        action: str,
        entity_type: str,
        entity_id: str,
        payload: dict[str, Any] | None = None,
    ) -> AuditEventRecord:
        event = AuditEventRecord(
            id=len(self.audit_events) + 1,
            actor_role=actor_role,
            module=module,
            action=action,
            entity_type=entity_type,
            entity_id=entity_id,
            payload=payload or {},
        )
        self.audit_events.append(event)
        return event


store = InMemoryStore()
