from dataclasses import dataclass, field
from typing import Any
from uuid import UUID, uuid4

from app.core.domain import (
    AuditEventRecord,
    NeedClusterRecord,
    ReportRecord,
    TaskRecord,
    WarehouseRecord,
)
from app.core.security import UserRole, hash_password


@dataclass
class UserRecord:
    email: str
    full_name: str
    role: UserRole
    password_hash: str
    id: UUID = field(default_factory=uuid4)
    is_active: bool = True


class InMemoryStore:
    """Shared state store for unit tests and local fallback when DATABASE_URL is unset."""

    def __init__(self) -> None:
        self.reset()

    def reset(self) -> None:
        self.users: dict[str, UserRecord] = {
            "citizen@reliefgrid.in": UserRecord(
                email="citizen@reliefgrid.in",
                full_name="Asha Citizen",
                role=UserRole.CITIZEN,
                password_hash=hash_password("CitizenPass!123"),
            ),
            "volunteer@reliefgrid.in": UserRecord(
                email="volunteer@reliefgrid.in",
                full_name="Rohan Volunteer",
                role=UserRole.VOLUNTEER,
                password_hash=hash_password("VolunteerPass!123"),
            ),
            "ngo@reliefgrid.in": UserRecord(
                email="ngo@reliefgrid.in",
                full_name="Meera NGO Manager",
                role=UserRole.NGO_MANAGER,
                password_hash=hash_password("NgoPass!123"),
            ),
            "coordinator@reliefgrid.in": UserRecord(
                email="coordinator@reliefgrid.in",
                full_name="Vikram Coordinator",
                role=UserRole.COORDINATOR,
                password_hash=hash_password("CoordinatorPass!123"),
            ),
            "admin@reliefgrid.in": UserRecord(
                email="admin@reliefgrid.in",
                full_name="ReliefGrid Admin",
                role=UserRole.ADMIN,
                password_hash=hash_password("AdminPass!123"),
            ),
        }
        self.reports: dict[UUID, ReportRecord] = {}
        self.clusters: dict[UUID, NeedClusterRecord] = {}
        self.warehouses: dict[UUID, WarehouseRecord] = {}
        self.stock: dict[UUID, dict[str, dict[str, Any]]] = {}
        self.tasks: dict[UUID, TaskRecord] = {}
        self.sentinel_alerts: dict[UUID, dict[str, Any]] = {}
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
