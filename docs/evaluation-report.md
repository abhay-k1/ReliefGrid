# ReliefGrid — Simulator Evaluation Report (20-Seed Benchmark)

> **Scope & Honesty Note**: All results below come from `backend/app/modules/simulator/runner.py` replaying synthetic flood scenarios across seeds `1..20`. They measure relative behaviour under stated assumptions, not a live field deployment.

## 1. Experiment Setup

- **Seeds**: `1` through `20` (paired comparison on identical scenarios per seed).
- **Scenario parameters**: 4 geographic zones (`ZONE-14`, `ZONE-07`, `ZONE-21`, `ZONE-03`), of which 2 (`ZONE-07`, `ZONE-03`) are blackout zones with real needs but zero incoming reports; 2 closed road segments (`ZONE-07`, `ZONE-14` accessible only by boat); 4 resources (2 rescue boats, 1 truck, 1 medical van); 18 true needs + 4 injected false/rumour reports per seed.
- **Strategies compared**:
  1. **Baseline A (FCFS)**: Arrival-order dispatch; sees reported needs + false reports; misses blackout zones.
  2. **Baseline B (Greedy)**: Urgency-ranked nearest-supply; sees reported needs + false reports; misses blackout zones.
  3. **ReliefGrid**: Filters false reports via credibility scoring, flags blackout zones via Poisson silent-zone detection ($s_z < 0.05$), and dispatches with skill, boat-only road, and zone-equity constraints.

## 2. Observed Results (Mean across 20 Seeds)

| Strategy | Blackout Zones Detected | Critical-Need Coverage | Wasted Dispatches | Median Response (Reported / All) |
| :--- | :---: | :---: | :---: | :---: |
| **Baseline A: FCFS** | 0 / 40 | `45.4%` | `4.0 / run` | `14.75 ± 5.84 min` |
| **Baseline B: Greedy** | 0 / 40 | `74.6%` | `4.0 / run` | `15.35 ± 6.19 min` |
| **ReliefGrid** | **40 / 40 (100%)** | **80.1%** | **0.0 / run** | `38.46 ± 12.08 min` |

## 3. Key Takeaways & Trade-offs

- **Misinformation filtering**: ReliefGrid eliminated all `4.0` wasted dispatches per run (`0.0` vs `4.0`), preserving scarce boat trips for verified emergencies.
- **Silent-zone discovery**: Poisson detection flagged `40 / 40` blackout zones across the 20 seeds, whereas both report-only baselines missed them completely.
- **Critical-need coverage**: ReliefGrid achieved the highest critical-need coverage (`80.1%` vs `74.6%` greedy and `45.4%` FCFS).
- **Capacity trade-off**: Because ReliefGrid also serves the newly discovered blackout zones (doubling the active boat-only demand with the same 2 boats), median response time increases to `38.46 min` on later-wave trips—demonstrating why Phase 1 pre-positioning of boats near high-risk wards is essential.
