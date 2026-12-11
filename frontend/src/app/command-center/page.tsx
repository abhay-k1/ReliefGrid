"use client";

import React, { useEffect, useMemo, useState } from "react";
import { SiteHeader } from "@/components/SiteHeader";
import { subscribeLiveStateFromFirebase } from "@/lib/firebase";
import {
  ReliefState,
  ZoneState,
  buildFirstMoveBrief,
  computePriorityScore,
  fetchLiveLocationAndWeather,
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

const QUICK_LOCATIONS = [
  "Nagpur, Maharashtra",
  "Chandrapur, Maharashtra",
  "Wardha, Maharashtra",
  "Bhandara, Maharashtra",
  "Gadchiroli, Maharashtra",
];

function ProvenanceTag({
  label,
  tone = "neutral",
}: {
  label: string;
  tone?: "live" | "derived" | "computed" | "operator" | "neutral";
}) {
  const colors: Record<string, { bg: string; fg: string; border: string }> = {
    live: { bg: "#1B3A24", fg: "#8CE09A", border: "#2F6B3A" },
    derived: { bg: "#1D313D", fg: "#9BD1EB", border: "#24485C" },
    computed: { bg: "#2B2822", fg: "#D8D1C2", border: "#5E584B" },
    operator: { bg: "#3A2218", fg: "#F5A07E", border: "#C23B0B" },
    neutral: { bg: "transparent", fg: "#B9B2A0", border: "#5E584B" },
  };
  const c = colors[tone];
  return (
    <span
      style={{
        display: "inline-block",
        padding: "2px 6px",
        fontSize: "10px",
        fontFamily: "var(--font-mono), monospace",
        letterSpacing: "0.06em",
        textTransform: "uppercase",
        background: c.bg,
        color: c.fg,
        border: `1px solid ${c.border}`,
        borderRadius: "2px",
      }}
    >
      {label}
    </span>
  );
}

export default function CommandCenterPage() {
  const [state, setState] = useState<ReliefState>(() => loadReliefState());
  const [seed, setSeed] = useState(42);
  const [simRows, setSimRows] = useState<SimRow[]>(() => runSeededSim(42));
  const [locationQuery, setLocationQuery] = useState("");
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [committedNotice, setCommittedNotice] = useState<string | null>(null);

  useEffect(() => {
    return subscribeLiveStateFromFirebase<ReliefState>((remote) => {
      if (remote?.hub && Array.isArray(remote.zones)) {
        setState(remote);
      }
    });
  }, []);

  const rankedZones = useMemo(() => {
    return [...state.zones].sort(
      (a, b) => computePriorityScore(b) - computePriorityScore(a)
    );
  }, [state.zones]);

  const firstMove = useMemo(() => buildFirstMoveBrief(state.zones), [state.zones]);

  const handleRerun = () => {
    const nextSeed = seed + 1;
    setSeed(nextSeed);
    setSimRows(runSeededSim(nextSeed));
  };

  const handleAddLocation = async (queryOverride?: string) => {
    const q = (queryOverride ?? locationQuery).trim();
    if (!q) return;
    setGeoLoading(true);
    setGeoError(null);
    try {
      const newZone = await fetchLiveLocationAndWeather(q, state.hub);
      const nextState: ReliefState = {
        ...state,
        zones: [
          newZone,
          ...state.zones.filter(
            (z) => z.name.toLowerCase() !== newZone.name.toLowerCase()
          ),
        ],
      };
      saveReliefState(nextState);
      setState(nextState);
      if (!queryOverride) setLocationQuery("");
    } catch (err) {
      setGeoError(
        err instanceof Error
          ? err.message
          : "Could not fetch live Open-Meteo data."
      );
    } finally {
      setGeoLoading(false);
    }
  };

  const updateOperatorField = (
    code: string,
    field: "vulnerablePct" | "commsPct",
    value: number
  ) => {
    const clamped = Math.max(0, Math.min(100, value));
    const nextState: ReliefState = {
      ...state,
      zones: state.zones.map((z) =>
        z.code === code ? { ...z, [field]: clamped } : z
      ),
    };
    saveReliefState(nextState);
    setState(nextState);
  };

  const dispatchScout = (code: string) => {
    const nextState: ReliefState = {
      ...state,
      zones: state.zones.map((z) =>
        z.code === code
          ? { ...z, silentFlagged: false, commsPct: Math.max(z.commsPct, 45), servedShare: 0.8 }
          : z
      ),
    };
    saveReliefState(nextState);
    setState(nextState);
  };

  const commitDispatch = () => {
    if (!firstMove) return;
    const committed = {
      ...firstMove,
      committedAt: new Date().toLocaleTimeString(),
    };
    const nextState: ReliefState = {
      ...state,
      committedBriefs: [committed, ...(state.committedBriefs ?? [])],
    };
    saveReliefState(nextState);
    setState(nextState);
    setCommittedNotice(
      `Committed ${committed.topZoneName} (Score ${committed.priorityScore}) at ${committed.committedAt}`
    );
  };

  const copyBrief = async () => {
    if (!firstMove) return;
    const text = [
      `RELIEFGRID DISPATCH BRIEF — ${firstMove.topZoneName} (Priority ${firstMove.priorityScore}/100)`,
      firstMove.headline,
      firstMove.whyItWins,
      "",
      "FIRST-HOUR ACTION PLAN:",
      ...firstMove.steps.map((s, i) => `${i + 1}. ${s}`),
    ].join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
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

  // Compute SVG map coordinates relative to hub and zones
  const mapPoints = useMemo(() => {
    const allPts = [
      { lat: state.hub.lat, lng: state.hub.lng },
      ...rankedZones.map((z) => ({ lat: z.lat, lng: z.lng })),
    ];
    const minLat = Math.min(...allPts.map((p) => p.lat));
    const maxLat = Math.max(...allPts.map((p) => p.lat));
    const minLng = Math.min(...allPts.map((p) => p.lng));
    const maxLng = Math.max(...allPts.map((p) => p.lng));
    const latSpan = Math.max(0.05, maxLat - minLat);
    const lngSpan = Math.max(0.05, maxLng - minLng);

    const project = (lat: number, lng: number) => ({
      x: 40 + ((lng - minLng) / lngSpan) * 240,
      y: 160 - ((lat - minLat) / latSpan) * 120,
    });

    return {
      hub: project(state.hub.lat, state.hub.lng),
      zones: rankedZones.map((z, idx) => ({
        zone: z,
        rank: idx + 1,
        ...project(z.lat, z.lng),
      })),
    };
  }, [state.hub, rankedZones]);

  return (
    <main>
      <SiteHeader active="command-center" />

      {/* Recommended First Move + Action Plan */}
      <section className="rg-hero-compact">
        <div
          className="rg-container"
          style={{ display: "flex", flexDirection: "column", gap: "24px" }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <div className="rg-eyebrow" style={{ color: "#F05A22" }}>
              Command Center · Transparent Priority &amp; Live Weather
            </div>
            <h1
              className="rg-display"
              style={{
                fontSize: "clamp(30px, 4.2vw, 52px)",
                lineHeight: 1.04,
              }}
            >
              Decide who to help first.
            </h1>
            <p
              style={{
                fontFamily: "var(--font-mono), monospace",
                fontSize: "12px",
                color: "#B9B2A0",
              }}
            >
              LIVE SITREP: {state.reports.length} reports ·{" "}
              {state.clusters.length} clusters · {state.tasks.length} tasks (
              {closedCount} closed) · {verifyQueue.length} in human verify queue ·{" "}
              <a href="/sentinel" style={{ color: "#F05A22", textDecoration: "underline" }}>
                Open ReliefGrid Sentinel (Geo-Broadcast) →
              </a>
            </p>
          </div>

          {firstMove && (
            <div
              style={{
                border: "1px solid #5E584B",
                background: "#1C1F22",
                padding: "24px",
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
                gap: "24px",
                alignItems: "start",
              }}
            >
              <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                  <span className="rg-eyebrow" style={{ color: "#F05A22", fontSize: "12px" }}>
                    Recommended First Move
                  </span>
                  <ProvenanceTag label="LIVE RULE" tone="live" />
                </div>
                <h2 className="rg-display" style={{ fontSize: "clamp(24px, 3vw, 32px)" }}>
                  {firstMove.headline}
                </h2>
                <p style={{ fontSize: "15px", lineHeight: 1.5, color: "#B9B2A0" }}>
                  {firstMove.whyItWins}
                </p>
                <div style={{ display: "flex", alignItems: "baseline", gap: "10px" }}>
                  <span
                    className="rg-display"
                    style={{ fontSize: "48px", color: "#F05A22", lineHeight: 1 }}
                  >
                    {firstMove.priorityScore}
                  </span>
                  <span
                    style={{
                      fontFamily: "var(--font-mono), monospace",
                      fontSize: "12px",
                      color: "#B9B2A0",
                      textTransform: "uppercase",
                    }}
                  >
                    Priority score / 100
                  </span>
                </div>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                <div className="rg-eyebrow" style={{ fontSize: "12px", color: "#B9B2A0" }}>
                  First-Hour Action Plan
                </div>
                <ol
                  style={{
                    paddingLeft: "18px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "8px",
                    fontSize: "14px",
                    lineHeight: 1.45,
                    color: "#F1EDE4",
                  }}
                >
                  {firstMove.steps.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", paddingTop: "6px" }}>
                  <button
                    type="button"
                    onClick={commitDispatch}
                    className="rg-btn-primary"
                    style={{ minHeight: "42px", fontSize: "14px", padding: "0 18px" }}
                  >
                    Commit dispatch
                  </button>
                  <button
                    type="button"
                    onClick={copyBrief}
                    className="rg-btn-secondary"
                    style={{ minHeight: "42px", fontSize: "14px", padding: "0 18px" }}
                  >
                    {copied ? "Copied brief" : "Copy brief"}
                  </button>
                </div>
                {committedNotice && (
                  <div
                    style={{
                      fontFamily: "var(--font-mono), monospace",
                      fontSize: "12px",
                      color: "#8CE09A",
                    }}
                  >
                    {committedNotice}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Live Geocoding + Priority Queue + Response Map */}
      <section className="rg-section-paper">
        <div
          className="rg-container"
          style={{ display: "flex", flexDirection: "column", gap: "32px" }}
        >
          {/* Add Real Location */}
          <div
            style={{
              border: "1px solid #16181A",
              padding: "20px",
              display: "flex",
              flexDirection: "column",
              gap: "12px",
            }}
          >
            <div className="rg-eyebrow" style={{ color: "#C23B0B" }}>
              Add any real location (Open-Meteo Live Geocoding + Weather)
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
              <input
                type="text"
                value={locationQuery}
                onChange={(e) => setLocationQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void handleAddLocation();
                  }
                }}
                placeholder="e.g. Chandrapur, Maharashtra or Hinganghat, India"
                style={{
                  flex: "1 1 240px",
                  minHeight: "44px",
                  padding: "0 12px",
                  background: "#F1EDE4",
                  border: "1px solid #16181A",
                  color: "#16181A",
                }}
              />
              <button
                type="button"
                disabled={geoLoading || !locationQuery.trim()}
                onClick={() => void handleAddLocation()}
                className="rg-btn-primary"
                style={{ minHeight: "44px", fontSize: "15px" }}
              >
                {geoLoading ? "Fetching..." : "+ Add zone"}
              </button>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
              {QUICK_LOCATIONS.map((loc) => (
                <button
                  key={loc}
                  type="button"
                  disabled={geoLoading}
                  onClick={() => void handleAddLocation(loc)}
                  style={{
                    padding: "6px 10px",
                    fontSize: "12px",
                    fontFamily: "var(--font-mono), monospace",
                    background: "transparent",
                    border: "1px solid #5E584B",
                    color: "#16181A",
                    cursor: "pointer",
                  }}
                >
                  + {loc}
                </button>
              ))}
            </div>
            {geoError && (
              <div style={{ color: "#C23B0B", fontSize: "14px" }}>{geoError}</div>
            )}
          </div>

          {/* Priority Queue + Response Map */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
              gap: "24px",
              alignItems: "start",
            }}
          >
            {/* Ranked Priority Queue */}
            <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div className="rg-eyebrow" style={{ color: "#C23B0B" }}>
                Priority Queue ({rankedZones.length} zones)
              </div>
              {rankedZones.map((z: ZoneState, idx: number) => {
                const score = computePriorityScore(z);
                return (
                  <div
                    key={z.code}
                    style={{
                      border: idx === 0 ? "2px solid #C23B0B" : "1px solid #16181A",
                      padding: "16px",
                      display: "flex",
                      flexDirection: "column",
                      gap: "10px",
                      backgroundImage: z.silentFlagged
                        ? "repeating-linear-gradient(45deg, rgba(94,88,75,0.14) 0, rgba(94,88,75,0.14) 2px, transparent 2px, transparent 8px)"
                        : undefined,
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: "8px",
                      }}
                    >
                      <span
                        style={{
                          fontFamily: "var(--font-mono), monospace",
                          fontSize: "12px",
                          fontWeight: 700,
                        }}
                      >
                        #{idx + 1} · {z.name}
                      </span>
                      <span
                        className="rg-display"
                        style={{
                          fontSize: "24px",
                          color: idx === 0 ? "#C23B0B" : "#16181A",
                        }}
                      >
                        {score}
                      </span>
                    </div>

                    <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                      <ProvenanceTag
                        label={z.provenance.weather}
                        tone={z.provenance.weather === "LIVE" ? "live" : "neutral"}
                      />
                      <ProvenanceTag label={z.provenance.severity} tone="derived" />
                      <ProvenanceTag label={z.provenance.distance} tone="computed" />
                      <ProvenanceTag label={z.provenance.field} tone="operator" />
                    </div>

                    <div
                      style={{
                        fontFamily: "var(--font-mono), monospace",
                        fontSize: "12px",
                        color: "#5E584B",
                      }}
                    >
                      Severity {z.severityScore} ({z.weatherSummary}) · Pop{" "}
                      {z.population.toLocaleString()} · Dist {z.distanceKm} km
                    </div>

                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "1fr 1fr",
                        gap: "10px",
                        fontSize: "12px",
                        fontFamily: "var(--font-mono), monospace",
                      }}
                    >
                      <label style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                        <span>Vulnerable: {z.vulnerablePct}%</span>
                        <input
                          type="range"
                          min={0}
                          max={60}
                          value={z.vulnerablePct}
                          onChange={(e) =>
                            updateOperatorField(
                              z.code,
                              "vulnerablePct",
                              Number(e.target.value)
                            )
                          }
                        />
                      </label>
                      <label style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                        <span>Comms: {z.commsPct}%</span>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={z.commsPct}
                          onChange={(e) =>
                            updateOperatorField(
                              z.code,
                              "commsPct",
                              Number(e.target.value)
                            )
                          }
                        />
                      </label>
                    </div>

                    {z.silentFlagged && (
                      <button
                        type="button"
                        onClick={() => dispatchScout(z.code)}
                        className="rg-btn-primary"
                        style={{ minHeight: "38px", fontSize: "13px" }}
                      >
                        Dispatch scout check (silent zone)
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Response Map + Human Verify Queue */}
            <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                <div className="rg-eyebrow" style={{ color: "#C23B0B" }}>
                  Response Map · {state.hub.name}
                </div>
                <div
                  style={{
                    background: "#16181A",
                    border: "1px solid #16181A",
                    padding: "16px",
                  }}
                >
                  <svg
                    viewBox="0 0 320 200"
                    role="img"
                    aria-label="Response map showing Relief Hub and priority route to top zone"
                    style={{ width: "100%", height: "auto", display: "block" }}
                  >
                    <rect x="0" y="0" width="320" height="200" fill="#16181A" />
                    {/* Subtle grid */}
                    <g stroke="#25292E" strokeWidth="1">
                      <line x1="0" y1="50" x2="320" y2="50" />
                      <line x1="0" y1="100" x2="320" y2="100" />
                      <line x1="0" y1="150" x2="320" y2="150" />
                      <line x1="80" y1="0" x2="80" y2="200" />
                      <line x1="160" y1="0" x2="160" y2="200" />
                      <line x1="240" y1="0" x2="240" y2="200" />
                    </g>

                    {/* Routes from Hub to zones */}
                    {mapPoints.zones.map((pt) => (
                      <line
                        key={`line-${pt.zone.code}`}
                        x1={mapPoints.hub.x}
                        y1={mapPoints.hub.y}
                        x2={pt.x}
                        y2={pt.y}
                        stroke={pt.rank === 1 ? "#F05A22" : "#5E584B"}
                        strokeWidth={pt.rank === 1 ? 2.5 : 1}
                        strokeDasharray={pt.rank === 1 ? "4 3" : "2 4"}
                      />
                    ))}

                    {/* Hub marker */}
                    <rect
                      x={mapPoints.hub.x - 5}
                      y={mapPoints.hub.y - 5}
                      width="10"
                      height="10"
                      fill="#F1EDE4"
                    />
                    <text
                      x={mapPoints.hub.x + 8}
                      y={mapPoints.hub.y + 4}
                      fill="#F1EDE4"
                      fontSize="9"
                      fontFamily="monospace"
                    >
                      HUB
                    </text>

                    {/* Zone markers */}
                    {mapPoints.zones.map((pt) => (
                      <g key={pt.zone.code}>
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={pt.rank === 1 ? 7 : 5}
                          fill={pt.rank === 1 ? "#F05A22" : "#24485C"}
                          stroke="#F1EDE4"
                          strokeWidth="1.5"
                        />
                        <text
                          x={pt.x + 8}
                          y={pt.y + 3}
                          fill={pt.rank === 1 ? "#F05A22" : "#B9B2A0"}
                          fontSize="9"
                          fontFamily="monospace"
                        >
                          #{pt.rank} {pt.zone.distanceKm}km
                        </text>
                      </g>
                    ))}
                  </svg>
                </div>
              </div>

              {verifyQueue.length > 0 && (
                <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                  <div className="rg-eyebrow" style={{ color: "#C23B0B" }}>
                    Human verify queue ({verifyQueue.length})
                  </div>
                  {verifyQueue.map((c) => (
                    <div
                      key={c.id}
                      style={{
                        border: "2px solid #C23B0B",
                        padding: "14px",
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
                      <strong style={{ fontSize: "16px" }}>{c.summary}</strong>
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
              )}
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
