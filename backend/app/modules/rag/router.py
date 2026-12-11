from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from app.core.security import UserRole, get_optional_role
from app.core.store import store
from app.modules.rag.service import get_kb_chunks, query_knowledge_base

router = APIRouter(prefix="/rag", tags=["9. RAG Knowledge Assistant"])


class RagQueryRequest(BaseModel):
    question: str = Field(..., min_length=3, max_length=1000)
    top_k: int = Field(default=3, ge=1, le=5)


@router.get("/documents")
def list_knowledge_documents() -> dict:
    chunks = get_kb_chunks()
    return {
        "chunk_count": len(chunks),
        "sources": sorted({c.source_file for c in chunks}),
    }


@router.post("/query")
def query_rag(
    payload: RagQueryRequest,
    role: UserRole = Depends(get_optional_role),
) -> dict:
    """Retrieve grounded disaster guidelines from the pgvector-compatible knowledge base."""
    result = query_knowledge_base(payload.question, top_k=payload.top_k)
    store.log_audit(
        actor_role=role.value,
        module="rag",
        action="knowledge_queried",
        entity_type="rag_query",
        entity_id=payload.question[:60],
        payload={"citations": result["citations"]},
    )
    return result
