# ReliefGrid — Module 4: Implementation Roadmap, Deliverables & Risk Management

## 1. Ten-Week Build Plan

The build runs in five phases over ten weeks, with **CI/CD** (Weeks 1–10) and the **Disaster Simulator** (Weeks 3–10) running as continuous tracks alongside every phase.

| Phase | Weeks | Focus |
| :--- | :--- | :--- |
| **1. Foundations** | W1–W2 | Authentication, 5-role RBAC, PostgreSQL + PostGIS schema, report intake, first CI pipeline |
| **2. AI Triage** | W3–W4 | Multilingual extraction, geo-time deduplication, credibility scoring, synthetic scenario generator |
| **3. Optimization & Dispatch** | W5–W6 | Capacitated routing/matching, task lifecycle with timers, messaging & escalation |
| **4. Command Center & PWA** | W7–W8 | Live coordinator map, silent-zone coverage gaps, volunteer task feed, offline-first PWA sync |
| **5. Evaluation & Polish** | W9–W10 | Multi-seed simulator runs, ablations, grounded situation reports, demo preparation |

### Milestone Gates
1. **End of Week 4**: Extraction and deduplication meet baseline F1/pairwise metrics on the frozen golden set.
2. **End of Week 6**: Report-to-delivery pipeline works end to end.
3. **End of Week 10**: Live demo and 20-seed evaluation results ready.

---

## 2. Suggested Team Split (Four Roles)

| Role | Ownership |
| :--- | :--- |
| **Front end** | Citizen & volunteer PWA, offline sync, coordinator command center, mobile optimization |
| **Back end and platform** | FastAPI modular monolith, PostGIS, auth/RBAC, dispatch workflow, messaging, CI/CD & Cloudflare/container deployment |
| **AI and NLP** | Speech & extraction, deduplication, credibility model, photo triage, prompt-injection screening, prompt/model versioning |
| **Optimization and simulation** | Routing & matching engine, silent-zone detection, forecasting, synthetic scenario generator, simulator & evaluation |

---

## 3. Deliverables Checklist

- [x] Working platform covering intake, triage, optimization, dispatch, and command center (`backend/` + `frontend/`).
- [x] Reproducible 3-strategy disaster simulator and multi-seed evaluation report (`docs/evaluation-report.md`).
- [x] Architecture document (`docs/architecture.md`), PostGIS schema (`docs/schema.sql`), and OpenAPI reference (`/docs` on FastAPI).
- [x] Automated CI pipeline with backend unit/AI/safety/simulator tests and frontend lint/build (`.github/workflows/ci.yml`).
- [x] Live deployment on Cloudflare Pages (`https://reliefgrid.pages.dev`) and local container stack (`docker-compose.yml`).
- [x] Live demo script replaying a flood scenario end to end (see Section 6 below).

---

## 4. Core Scope vs. Stretch Goals

### Core Scope (Must Ship)
1. Citizen PWA with offline report queueing.
2. Extraction, deduplication, and credibility scoring.
3. Matching and routing for water, food, and rescue resources.
4. Coordinator command center with coverage-gap / silent-zone detection.
5. Automated dispatch with follow-up and reassignment.
6. Simulator with three-strategy comparison (FCFS vs. Greedy vs. ReliefGrid).

### Stretch Goals
- Predictive pre-positioning from rainfall and terrain data.
- Public transparency ledger of deliveries.
- Satellite flood-extent layer from Sen1Floods11-style models.
- Voice-note intake in more regional languages.
- Fairness dashboard comparing served share against estimated need per zone.
- Pilot or table-top exercise with a local volunteer group or disaster-management office.

---

## 5. Risk Register

| Risk | Likelihood | Mitigation |
| :--- | :--- | :--- |
| Scope grows beyond 10 weeks | High | Freeze the 6 core scope items; treat everything else as stretch |
| No real Indian-language disaster data | High | Seeded synthetic generator + small hand-labelled test set; state limitation clearly |
| Solver too slow under load | Medium | Rolling horizon, per-run time budget, greedy fallback behind `use_optimizer` feature flag |
| LLM cost or rate limits | Medium | Cache results, batch calls, smaller extraction model, rule-based fallback |
| Messaging approvals / paid accounts | Medium | Mock messaging adapter behind a shared interface before live Twilio/WhatsApp |
| Synthetic results look too good | Medium | Vary noise/load across 20+ seeds, report spread, include ablations |
| Privacy or ethical objections | Medium | Synthetic data only until privacy review; human override on all consequential actions |

---

## 6. Live Demo Script (5 Minutes)

1. **Citizen Intake (`/report`)**: Toggle **Offline mode ON**, submit `"paani bahut badh gaya hai, 12 log chhat par, 2 bacche"`, show it queued offline, then reconnect & sync.
2. **Volunteer Feed (`/volunteer`)**: Accept the assigned boat rescue task, mark **En route**, and confirm **Delivered**.
3. **Command Center (`/command-center`)**: Inspect hatched silent zones (`ZONE-07`, `ZONE-03`), dispatch a scout check, and run the 3-strategy simulator across seeds.
4. **Architecture & Roadmap (`/architecture`, `/roadmap`)**: Review the 5-role RBAC boundaries, 8 core modules, and 10-week delivery plan.
