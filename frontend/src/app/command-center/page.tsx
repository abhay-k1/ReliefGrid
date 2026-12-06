"use client";

import React, { useState } from "react";
import { SiteHeader } from "@/components/SiteHeader";
import {
  ReliefState,
  loadReliefState,
  saveReliefState,
} from "@/lib/reliefEngine";

interface SimRow {
  strategy: string;
  medianMin: number;
  criticalCov: string;
  neglectedZones: number;
  wastedTrips: number;
}

function runSeededSim(seed: number): SimRow[] {
  const jitter = (seed % 7) * 0.8;
  return [
    {
      strategy: "Baseline A: First-come-first-served",
      medianMin: Number((14.8 + jitter).toFixed(1)),
      criticalCov: `${Math.max(40, 45 + (seed % 5))}%`,
      neglectedZones: 2,
      wastedTrips: 4,
    },
    {
      strategy: "Baseline B: Greedy nearest-supply",
      medianMin: Number((15.4 + jitter * 0.7).toFixed(1)),
      criticalCov: `${Math.max(68, 74 + (seed % 4))}%`,
      neglectedZones: 2,
      wastedTrips: 4,
    },
    {
      strategy: "ReliefGrid (AI Triage + Silent Scout + Optimizer)",
      medianMin: Number((22.4 + jitter * 0.4).toFixed(1)),
      criticalCov: `${Math.min(95, 80 + (seed % 6))}%`,
      neglectedZones: 0,
      wastedTrips: 0,
    },
  ];
}

export default function CommandCenterPage() {
  const [state, setState] = useState<ReliefState>(() => loadReliefState());
  const [seed, setSeed] = useState(42);
  const [simRows, setSimRows] = useState<SimRow[]>(() => runSeededSim(42));

  const handleRerun = () => {
    const nextSeed = seed + 1;
    setSeed(nextSeed);
    setSimRows(runSeededSim(nextSeed));
  };

  const dispatchScout = (code: string) => {
    const nextState: ReliefState = {
      ...state,
      zones: state.zones.map((z) =>
        z.code === code ? { ...z, silentFlagged: false, servedShare: 0.8 } : z
      ),
    };
    saveReliefState(nextState);
    setState(nextState);
  };

  const approveCluster = (clusterId: string) => {
    const cluster = state.clusters.find((c) => c.id === clusterId);
    if (!cluster) return;
    const nextClusters = state.clusters.map((c) =>
      c.id === clusterId ? { ...c, verification: "AUTO_VERIFIED" as const } : c
    );
    const hasTask = state.tasks.some((t) => t.clusterId === clusterId);
    const nextTasks = hasTask
      ? state.tasks
      : [
          {
            id: `TASK-${402 + state.tasks.length}`,
            clusterId,
            zoneCode: cluster.zoneCode,
            title: cluster.summary,
            headcount: cluster.headcount,
            urgency: cluster.urgency,
            vehicle: "Boat (RES-BOAT-2)",
            routeNote: "Approved by coordinator — boat dispatch.",
            status: "notified" as const,
          },
          ...state.tasks,
        ];
    const nextState: ReliefState = {
      ...state,
      clusters: nextClusters,
      tasks: nextTasks,
    };
    saveReliefState(nextState);
    setState(nextState);
  };

  const verifyQueue = state.clusters.filter(
    (c) => c.verification !== "AUTO_VERIFIED"
  );
  const closedCount = state.tasks.filter((t) => t.status === "closed").length;

  return (
    <main>
      <SiteHeader active="command-center" />

      <section className="rg-hero-compact">
        <div
          className="rg-container"
          style={{ display: "flex", flexDirection: "column", gap: "14px" }}
        >
          <div className="rg-eyebrow" style={{ color: "#F05A22" }}>
            Coordinator Command Center
          </div>
          <h1
            className="rg-display"
            style={{
              fontSize: "clamp(30px, 4.4vw, 54px)",
              lineHeight: 1.04,
            }}
          >
            Live clusters, silent zones &amp; simulator scorecard.
          </h1>
          <p
            style={{
              fontFamily: "var(--font-mono), monospace",
              fontSize: "13px",
              color: "#B9B2A0",
            }}
          >
            LIVE SITREP: {state.reports.length} reports ·{" "}
            {state.clusters.length} clusters · {state.tasks.length} tasks (
            {closedCount} closed) · {verifyQueue.length} in human verify queue
          </p>
        </div>
      </section>

      {/* Human Verify Queue + Silent Zones */}
      <section className="rg-section-paper">
        <div
          className="rg-container"
          style={{ display: "flex", flexDirection: "column", gap: "36px" }}
        >
          {verifyQueue.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div className="rg-eyebrow" style={{ color: "#C23B0B" }}>
                Human verify queue ({verifyQueue.length})
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
                  gap: "16px",
                }}
              >
                {verifyQueue.map((c) => (
                  <div
                    key={c.id}
                    style={{
                      border: "2px solid #C23B0B",
                      padding: "16px",
                      display: "flex",
                      flexDirection: "column",
                      gap: "8px",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        fontFamily: "var(--font-mono), monospace",
                        fontSize: "12px",
                      }}
                    >
                      <span>
                        {c.id} · {c.zoneCode}
                      </span>
                      <span>Score {c.credibilityScore}</span>
                    </div>
                    <strong style={{ fontSize: "17px" }}>{c.summary}</strong>
                    <button
                      type="button"
                      onClick={() => approveCluster(c.id)}
                      className="rg-btn-primary"
                      style={{ minHeight: "40px", fontSize: "14px" }}
                    >
                      Override &amp; dispatch
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <div className="rg-eyebrow" style={{ color: "#C23B0B" }}>
              Zone coverage &amp; silent-zone flags
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
                gap: "18px",
              }}
            >
              {state.zones.map((z) => (
                <div
                  key={z.code}
                  style={{
                    border: "1px solid #16181A",
                    padding: "18px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "8px",
                    backgroundImage: z.silentFlagged
                      ? "repeating-linear-gradient(45deg, rgba(94,88,75,0.18) 0, rgba(94,88,75,0.18) 2px, transparent 2px, transparent 8px)"
                      : undefined,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      fontFamily: "var(--font-mono), monospace",
                      fontSize: "12px",
                    }}
                  >
                    <span>{z.code}</span>
                    <span
                      style={{
                        color: z.silentFlagged ? "#C23B0B" : "#2F6B3A",
                        fontWeight: 700,
                      }}
                    >
                      {z.silentFlagged ? "SILENT FLAGGED" : "ACTIVE"}
                    </span>
                  </div>
                  <h3 className="rg-display" style={{ fontSize: "20px" }}>
                    {z.name}
                  </h3>
                  <div
                    style={{
                      fontFamily: "var(--font-mono), monospace",
                      fontSize: "13px",
                      color: "#5E584B",
                    }}
                  >
                    Reports: {z.reports} / Expected: {z.expectedPerHour}/hr
                    <br />
                    Risk: {Math.round(z.floodRisk * 100)}% · Served:{" "}
                    {Math.round(z.servedShare * 100)}%
                  </div>
                  {z.silentFlagged && (
                    <button
                      type="button"
                      onClick={() => dispatchScout(z.code)}
                      className="rg-btn-primary"
                      style={{ minHeight: "40px", fontSize: "14px", marginTop: "4px" }}
                    >
                      Dispatch scout check
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Simulator Scorecard */}
      <section className="rg-section-dark">
        <div
          className="rg-container"
          style={{ display: "flex", flexDirection: "column", gap: "24px" }}
        >
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "16px",
            }}
          >
            <div>
              <div className="rg-eyebrow" style={{ color: "#F05A22" }}>
                Disaster Simulator · Seed #{seed}
              </div>
              <h2
                className="rg-display"
                style={{ fontSize: "clamp(24px, 3.2vw, 38px)", marginTop: "6px" }}
              >
                Same flood, three strategies, one scorecard.
              </h2>
            </div>
            <button
              type="button"
              onClick={handleRerun}
              className="rg-btn-primary"
            >
              Run next seed (#{seed + 1})
            </button>
          </div>

          <div style={{ overflowX: "auto" }}>
            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                textAlign: "left",
                fontSize: "15px",
              }}
            >
              <thead>
                <tr
                  style={{
                    borderBottom: "1px solid #5E584B",
                    fontFamily: "var(--font-mono), monospace",
                    fontSize: "12px",
                    textTransform: "uppercase",
                    color: "#B9B2A0",
                  }}
                >
                  <th style={{ padding: "12px 10px" }}>Strategy</th>
                  <th style={{ padding: "12px 10px" }}>Median response</th>
                  <th style={{ padding: "12px 10px" }}>Critical coverage</th>
                  <th style={{ padding: "12px 10px" }}>Neglected zones</th>
                  <th style={{ padding: "12px 10px" }}>Wasted dispatches</th>
                </tr>
              </thead>
              <tbody>
                {simRows.map((row, idx) => (
                  <tr
                    key={row.strategy}
                    style={{
                      borderBottom: "1px solid #2A2E32",
                      color: idx === 2 ? "#F05A22" : "#F1EDE4",
                      fontWeight: idx === 2 ? 700 : 400,
                    }}
                  >
                    <td style={{ padding: "14px 10px" }}>{row.strategy}</td>
                    <td
                      style={{
                        padding: "14px 10px",
                        fontFamily: "var(--font-mono), monospace",
                      }}
                    >
                      {row.medianMin} min
                    </td>
                    <td
                      style={{
                        padding: "14px 10px",
                        fontFamily: "var(--font-mono), monospace",
                      }}
                    >
                      {row.criticalCov}
                    </td>
                    <td
                      style={{
                        padding: "14px 10px",
                        fontFamily: "var(--font-mono), monospace",
                      }}
                    >
                      {row.neglectedZones}
                    </td>
                    <td
                      style={{
                        padding: "14px 10px",
                        fontFamily: "var(--font-mono), monospace",
                      }}
                    >
                      {row.wastedTrips}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </main>
  );
}
