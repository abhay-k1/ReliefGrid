# ReliefGrid — Module 1: Project Foundation & System Architecture

> **Help, in order of need.**  
> ReliefGrid is a full-stack, AI-driven disaster response platform that turns scattered help requests into verified needs, matches them to the nearest supplies and volunteers under real constraints, and dispatches and tracks help automatically.

---

## 1. Core Differentiators

1. **It makes decisions** — A constraint-optimization engine produces dispatch plans (*who takes what, by which route, by when*), not just a map of pins.
2. **It treats misinformation as a core problem** — Every report receives a credibility score before it consumes resources; low-credibility reports go to a human verify queue rather than being silently deleted.
3. **It closes the loop** — The dispatch engine messages volunteers, waits for confirmation, reassigns on silence, and escalates unmet critical needs.
4. **It works where disasters happen** — An offline-first PWA and an SMS/WhatsApp fallback keep intake alive when connectivity drops.
5. **It can be proven** — A built-in disaster simulator compares ReliefGrid against first-come-first-served and greedy nearest-supply baselines on response time and coverage.
6. **It listens for silence** — Areas that cannot send reports due to power cuts or lost signal are detected statistically (Poisson expected-report model) and scouted first, with an equity term in the optimizer.

---

## 2. User Roles & Scoped Permissions

| Role | Identifier | Responsibilities | Main Screens |
| :--- | :--- | :--- | :--- |
| **Citizen** | `citizen` | Reports a need by app, SMS, or WhatsApp and tracks its status | Report form, status tracker |
| **Volunteer** | `volunteer` | Receives tasks, navigates routes, confirms delivery | Task feed, route view, confirmation |
| **NGO / Warehouse Manager** | `ngo_manager` | Registers stock and vehicles, approves dispatches | Inventory, requests, dispatch queue |
| **Government Coordinator** | `coordinator` | Monitors the whole operation, handles escalations and overrides | Command center, exception queue, reports |
| **Admin** | `admin` | Manages users, data sources, and system configuration | Admin console |

---

## 3. Three-Phase Disaster Workflow

1. **Phase 1 — Before the disaster (Preparedness)**
   - NGOs and warehouses register stock, vehicles, and volunteers with skills.
   - Forecasting models rank wards/villages by flood/cyclone risk and road-cutoff exposure.
   - The optimizer suggests where to pre-position supplies and boats.
2. **Phase 2 — During the disaster (Response)**
   - **Intake**: Citizen sends report via offline PWA, SMS, or WhatsApp (text, voice note, or photo).
   - **Triage**: AI extracts need type, headcount, vulnerable groups, urgency, and location; merges duplicates; assigns credibility score.
   - **Verification**: Mid/low-credibility reports route to a human verify queue.
   - **Optimization**: Matching engine assigns supplies, vehicles, and volunteers under capacity, skill, shift, and closed-road constraints.
   - **Dispatch**: Volunteers/NGOs are messaged automatically; silence triggers reassignment; overdue critical needs escalate.
   - **Confirmation**: Volunteer confirms delivery with a tap or photo, closing the need and updating warehouse stock.
3. **Phase 3 — After the disaster (Review)**
   - Automatic situation reports grounded in database queries.
   - Anonymized public ledger of what was delivered where.
   - Learning loop comparing predicted vs. actual demand.

---

## 4. Four-Stage Pipeline & Core Modules

Reports move left-to-right through four stages, while coordinators monitor and can override from above, and every stage reads/writes the shared data layer:

```
People & Channels:  [Citizens] ──► [Coordinator Command Center] ◄──► [Volunteers, NGOs]
                        │                     │                             ▲
Pipeline:          [1 Intake] ──► [2 AI Triage] ──► [3 Optimization] ──► [4 Dispatch]
                        │              │                   │                │
Shared Services:   [PostGIS DB]   [Queues & Timers]   [Model Services]   [OSRM & Weather]
```

### Core Module Boundaries (`backend/app/modules/`)

| Module | Responsibility | Primary Data |
| :--- | :--- | :--- |
| `intake` | Accepts app, SMS, and WhatsApp reports; stores raw text/audio/photos; records consent and location | `Report`, `MediaAsset` |
| `triage` | Transcribes, extracts structured fields, deduplicates, screens for prompt injection, scores credibility | `Need`, `NeedCluster`, `CredibilityScore` |
| `resources` | Tracks warehouses, stock items, vehicles, and volunteers with skills and availability | `Warehouse`, `StockItem`, `Vehicle`, `Volunteer` |
| `optimization` | Builds travel-time matrix, solves capacitated routing with time windows, re-plans on events | `DispatchPlan`, `Route`, `RoadStatus` |
| `dispatch` | Runs task lifecycle (`proposed → notified → accepted → en_route → delivered → closed`), timers, escalation | `Task`, `MessageLog` |
| `command_center` | Streams live map data, coverage gaps, silent-zone flags, exception queue, and coordinator overrides | `Zone`, `CoverageGap`, `Override` |
| `simulator` | Generates seeded scenarios, replays them under FCFS / greedy / ReliefGrid, records metrics | `Scenario`, `SimulationRun`, `Metric` |
| `admin` | Manages users, roles, data sources, feature flags, and append-only decision audit log | `User`, `DataSource`, `AuditEvent` |
