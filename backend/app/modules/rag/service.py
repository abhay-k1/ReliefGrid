import hashlib
import math
import re
from pathlib import Path
from typing import Any

from pydantic import BaseModel

EMBEDDING_DIM = 384
KB_DIR = Path(__file__).resolve().parents[4] / "docs" / "knowledge_base"


class RagChunk(BaseModel):
    chunk_id: str
    source_file: str
    section_title: str
    content: str
    embedding: list[float]


def embed_text(text: str, dim: int = EMBEDDING_DIM) -> list[float]:
    """Generate a normalized 384-dim feature vector compatible with pgvector(384)."""
    vec = [0.0] * dim
    tokens = re.findall(r"[a-z0-9\u0900-\u097f]+", text.lower())
    for tok in tokens:
        idx = int(hashlib.sha256(tok.encode("utf-8")).hexdigest(), 16) % dim
        vec[idx] += 1.0
    norm = math.sqrt(sum(v * v for v in vec)) or 1.0
    return [v / norm for v in vec]


def cosine_similarity(a: list[float], b: list[float]) -> float:
    return sum(x * y for x, y in zip(a, b))


def load_and_chunk_kb(kb_dir: Path = KB_DIR) -> list[RagChunk]:
    """Load markdown guidelines, clean text, split into section chunks, and embed."""
    chunks: list[RagChunk] = []
    if not kb_dir.exists():
        return chunks

    for md_path in sorted(kb_dir.glob("*.md")):
        raw = md_path.read_text(encoding="utf-8")
        sections = re.split(r"\n##\s+", raw)
        for idx, sec in enumerate(sections):
            cleaned = re.sub(r"\s+", " ", sec).strip()
            if len(cleaned) < 40:
                continue
            first_line = sec.strip().splitlines()[0].lstrip("# ").strip()
            chunks.append(
                RagChunk(
                    chunk_id=f"{md_path.stem}#{idx}",
                    source_file=md_path.name,
                    section_title=first_line[:120],
                    content=cleaned,
                    embedding=embed_text(cleaned),
                )
            )
    return chunks


_KB_CACHE: list[RagChunk] | None = None


def get_kb_chunks() -> list[RagChunk]:
    global _KB_CACHE
    if _KB_CACHE is None:
        _KB_CACHE = load_and_chunk_kb()
    return _KB_CACHE


def query_knowledge_base(question: str, top_k: int = 3) -> dict[str, Any]:
    """Retrieve grounded guideline passages and format a cited response."""
    chunks = get_kb_chunks()
    q_vec = embed_text(question)
    scored = [
        (cosine_similarity(q_vec, c.embedding), c)
        for c in chunks
    ]
    scored.sort(key=lambda pair: pair[0], reverse=True)
    top = [(round(score, 4), c) for score, c in scored[:top_k] if score > 0.05]

    if not top:
        return {
            "question": question,
            "retrieved_passages": [],
            "retrieved_facts": "No matching authoritative guideline was found in the knowledge base.",
            "recommendation": "Escalate to a human coordinator; do not improvise unverified emergency instructions.",
            "citations": [],
        }

    facts = " | ".join(f"[{c.source_file} - {c.section_title}] {c.content}" for _, c in top)
    citations = [
        {
            "chunk_id": c.chunk_id,
            "source_file": c.source_file,
            "section_title": c.section_title,
            "similarity": score,
            "excerpt": c.content[:240],
        }
        for score, c in top
    ]
    return {
        "question": question,
        "retrieved_passages": citations,
        "retrieved_facts": facts,
        "recommendation": (
            "Follow the cited guidelines above. Only dispatch trained units and verify "
            "location/headcount before committing resources."
        ),
        "citations": [f"{c['source_file']} ({c['section_title']})" for c in citations],
    }
