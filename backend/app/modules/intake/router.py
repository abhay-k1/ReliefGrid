from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status

from app.core.domain import ReportCreate, ReportRecord
from app.core.security import UserRole, get_optional_role
from app.core.store import store

router = APIRouter(prefix="/intake", tags=["1. Intake Service"])


@router.post("/reports", response_model=ReportRecord, status_code=status.HTTP_201_CREATED)
def submit_report(
    payload: ReportCreate,
    role: UserRole = Depends(get_optional_role),
) -> ReportRecord:
    """Accept an app, SMS, or WhatsApp report and record consent & location."""
    if not payload.consent_granted:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Consent must be granted before storing citizen report data.",
        )
    record = ReportRecord(**payload.model_dump())
    store.reports[record.id] = record
    store.log_audit(
        actor_role=role.value,
        module="intake",
        action="report_submitted",
        entity_type="report",
        entity_id=str(record.id),
        payload={"channel": record.channel.value, "media_kind": record.media_kind.value},
    )
    return record


@router.get("/reports/{report_id}", response_model=ReportRecord)
def get_report(report_id: UUID) -> ReportRecord:
    record = store.reports.get(report_id)
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Report not found.")
    return record
