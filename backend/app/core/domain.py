from datetime import datetime, timezone
from enum import Enum
from typing import Any
from uuid import UUID, uuid4

from pydantic import BaseModel, Field


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class GeoPoint(BaseModel):
    lat: float = Field(..., ge=-90.0, le=90.0)
    lng: float = Field(..., ge=-180.0, le=180.0)


class IntakeChannel(str, Enum):
    PWA = "pwa"
    SMS = "sms"
    WHATSAPP = "whatsapp"


class MediaKind(str, Enum):
    TEXT = "text"
    VOICE = "voice"
    PHOTO = "photo"


class NeedUrgency(str, Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    CRITICAL = "critical"


class VerificationStatus(str, Enum):
    AUTO_VERIFIED = "auto_verified"
    HUMAN_VERIFY_QUEUE = "human_verify_queue"
    HELD = "held"
    REJECTED = "rejected"


class TaskStatus(str, Enum):
    PROPOSED = "proposed"
    NOTIFIED = "notified"
    ACCEPTED = "accepted"
    DECLINED = "declined"
    EN_ROUTE = "en_route"
    DELIVERED = "delivered"
    CLOSED = "closed"
    ESCALATED = "escalated"


class ReportCreate(BaseModel):
    channel: IntakeChannel = IntakeChannel.PWA
    media_kind: MediaKind = MediaKind.TEXT
    raw_text: str = Field(..., min_length=1, max_length=4000)
    language_hint: str | None = None
    location: GeoPoint | None = None
    location_confidence: float = Field(default=1.0, ge=0.0, le=1.0)
    consent_granted: bool = True


class ReportRecord(ReportCreate):
    id: UUID = Field(default_factory=uuid4)
    received_at: datetime = Field(default_factory=utc_now)


class NeedClusterRecord(BaseModel):
    id: UUID = Field(default_factory=uuid4)
    zone_code: str
    need_type: str
    headcount: int = Field(default=1, ge=1)
    urgency: NeedUrgency = NeedUrgency.MEDIUM
    confirmation_count: int = Field(default=1, ge=1)
    credibility_score: float = Field(default=0.75, ge=0.0, le=1.0)
    verification: VerificationStatus = VerificationStatus.HUMAN_VERIFY_QUEUE
    location: GeoPoint
    created_at: datetime = Field(default_factory=utc_now)


class WarehouseCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=200)
    location: GeoPoint


class WarehouseRecord(WarehouseCreate):
    id: UUID = Field(default_factory=uuid4)


class StockItemUpsert(BaseModel):
    item_type: str = Field(..., min_length=1, max_length=100)
    quantity: int = Field(..., ge=0)
    unit: str = "units"


class TaskRecord(BaseModel):
    id: UUID = Field(default_factory=uuid4)
    cluster_id: UUID
    warehouse_id: UUID | None = None
    volunteer_id: UUID | None = None
    status: TaskStatus = TaskStatus.PROPOSED
    created_at: datetime = Field(default_factory=utc_now)
    confirmed_at: datetime | None = None


class AuditEventRecord(BaseModel):
    id: int
    actor_role: str
    module: str
    action: str
    entity_type: str
    entity_id: str
    payload: dict[str, Any] = Field(default_factory=dict)
    created_at: datetime = Field(default_factory=utc_now)
