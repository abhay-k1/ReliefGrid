# AI Usage Log — ReliefGrid (JD CAP Winter School 2026)

This log records actual AI tool usage during the development and hardening of ReliefGrid.

---

## Entry 1 — Repository Audit & JWT/RBAC Architecture
- **Date**: 2026-12-12
- **Tool Name**: Antigravity (Gemini 4 Hydrogen)
- **Development Task**: Full repository audit, gap analysis, and replacement of spoofable `X-Role` header auth with PBKDF2-HMAC-SHA256 + JWT Bearer authentication.
- **Prompt Excerpt**: *"Inspect the complete GitHub repository... Create a technical audit report... Implement secure password hashing... Enforce role-based access control on backend endpoints."*
- **Generated Output**: Audit report + `backend/app/core/security.py`, `backend/app/modules/auth/router.py`, and JWT-authenticated test suite.
- **Modifications Made**: Replaced SQLAlchemy Cython-dependent setup with pure-Python `psycopg` health/connection layer after verifying Windows App Control blocked `_cache_key_cy`.
- **Validation Performed**: Ran `python -m unittest discover -s tests -v` verifying `401` on unauthenticated/bad-password requests and `403` on citizen access to coordinator endpoints.
- **File / Component**: `backend/app/core/security.py`, `backend/app/modules/auth/router.py`, `backend/app/core/db.py`
- **Reason for Accepting / Modifying**: Accepted JWT + PBKDF2 design; modified DB adapter to avoid App Control DLL blocking while keeping PostgreSQL/PostGIS compatibility.

## Entry 2 — RAG Knowledge Base & Grounded Retrieval
- **Date**: 2026-12-12
- **Tool Name**: Antigravity + ReliefGrid RAG Service (`pgvector(384)` compatible)
- **Development Task**: Create sourced disaster guidelines (NDMA, WHO/IFRC, SDMA Maharashtra) and chunked vector retrieval endpoint.
- **Prompt Excerpt**: *"Implement Retrieval-Augmented Generation using pgvector... Display source references. The assistant must distinguish retrieved information from its own generated recommendations."*
- **Generated Output**: `docs/knowledge_base/*.md`, `backend/app/modules/rag/service.py`, `backend/app/modules/rag/router.py`.
- **Modifications Made**: Separated `retrieved_facts` and `recommendation` fields explicitly in the JSON response with `citations`.
- **Validation Performed**: `test_rag_retrieval_and_source_citations` verified roof-rescue queries retrieve `ndma_flood_safety.md` with similarity scores.
- **File / Component**: `backend/app/modules/rag/service.py`, `docs/knowledge_base/`
- **Reason for Accepting**: Prevents hallucinated emergency instructions by grounding responses in sourced SOPs.

## Entry 3 — MCP Server (8 Read-Only Tools)
- **Date**: 2026-12-12
- **Tool Name**: Antigravity + Model Context Protocol Python SDK (`mcp 2.3.0`)
- **Development Task**: Build an MCP server exposing read-only ReliefGrid operational tools.
- **Prompt Excerpt**: *"Build an actual MCP server that exposes approved ReliefGrid functionality to compatible AI clients... Read-only operations should be the default."*
- **Generated Output**: `backend/mcp_server.py` with 8 `@mcp.tool()` functions and audit logging.
- **Modifications Made**: Migrated `FastMCP` import to `from mcp.server.mcpserver import MCPServer` to match `mcp 2.3.0`.
- **Validation Performed**: `test_mcp_tools_execute_and_audit` executed all tools and verified audit log entries under `module="mcp"`.
- **File / Component**: `backend/mcp_server.py`
- **Reason for Accepting**: Enforces schema validation, PII restriction, and auditability for AI clients.

## Entry 4 — n8n Workflows & OpenClaw Operations Assistant
- **Date**: 2026-12-12
- **Tool Name**: Antigravity + n8n + OpenClaw
- **Development Task**: Implement 5 n8n workflow definitions, secured FastAPI webhook callbacks, and OpenClaw read-only briefing endpoint.
- **Prompt Excerpt**: *"Integrate OpenClaw as an AI-assisted operations interface... Integrate n8n for real workflow automation."*
- **Generated Output**: `n8n/workflows/reliefgrid_workflows.json`, `backend/app/modules/webhooks/router.py`, `openclaw/openclaw.config.json`, `backend/app/modules/assistant/router.py`.
- **Modifications Made**: Added `X-N8N-Secret` constant-time verification and blocked forbidden dispatch/broadcast prompts with `403 Forbidden` in OpenClaw.
- **Validation Performed**: `test_n8n_webhook_requires_secret_and_logs_execution` and `test_openclaw_briefing_is_read_only`.
- **File / Component**: `backend/app/modules/webhooks/router.py`, `backend/app/modules/assistant/router.py`
- **Reason for Accepting**: Ensures automation retries/logs work while keeping consequential actions under human coordinator control.
