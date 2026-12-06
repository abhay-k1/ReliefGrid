from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel

from app.core.domain import NeedClusterRecord, VerificationStatus
from app.core.security import UserRole, require_roles
from app.core.store import store

router = APIRouter(prefix="/triage", tags=["2. Triage Service"])


class VerifyDecision(BaseModel):
    verification: VerificationStatus


@router.get("/clusters", response_model=list[NeedClusterRecord])
def list_clusters(
    verification: VerificationStatus | None = None,
    _role: UserRole = Depends(
        require_roles(UserRole.NGO_MANAGER, UserRole.COORDINATOR, UserRole.ADMIN)
    ),
) -> list[NeedClusterRecord]:
    clusters = list(store.clusters.values())
    if verification is not None:
        clusters = [c for c in clusters if c.verification == verification]
    return clusters


@router.post("/clusters", response_model=NeedClusterRecord, status_code=status.HTTP_201_CREATED)
def register_cluster(
    cluster: NeedClusterRecord,
    role: UserRole = Depends(require_roles(UserRole.COORDINATOR, UserRole.ADMIN)),
) -> NeedClusterRecord:
    store.clusters[cluster.id] = cluster
    store.log_audit(
        actor_role=role.value,
        module="triage",
        action="cluster_created",
        entity_type="need_cluster",
        entity_id=str(cluster.id),
        payload={"urgency": cluster.urgency.value, "credibility": cluster.credibility_score},
    )
    return cluster


@router.patch("/clusters/{cluster_id}/verify", response_model=NeedClusterRecord)
def verify_cluster(
    cluster_id: UUID,
    decision: VerifyDecision,
    role: UserRole = Depends(
        require_roles(UserRole.NGO_MANAGER, UserRole.COORDINATOR, UserRole.ADMIN)
    ),
) -> NeedClusterRecord:
    cluster = store.clusters.get(cluster_id)
    if not cluster:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Cluster not found.")
    cluster.verification = decision.verification
    store.log_audit(
        actor_role=role.value,
        module="triage",
        action="cluster_verified",
        entity_type="need_cluster",
        entity_id=str(cluster_id),
        payload={"verification": decision.verification.value},
    )
    return cluster
