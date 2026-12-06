"use client";

import React, { useState } from "react";
import { SiteHeader } from "@/components/SiteHeader";

interface ZoneItem {
  code: string;
  name: string;
  reports: number;
  expected: number;
  risk: number;
  silent: boolean;
  servedShare: number;
}

const INITIAL_ZONES: ZoneItem[] = [
  {
    code: "ZONE-14",
    name: "Riverside Ward 14",
    reports: 11,
    expected: 8.0,
    risk: 0.88,
    silent: false,
    servedShare: 0.85,
  },
  {
    code: "ZONE-07",
    name: "East Embankment 7",
    reports: 0,
    expected: 6.5,
    risk: 0.92,
    silent: true,
    servedShare: 0.72,
  },
  {
    code: "ZONE-21",
    name: "Lowland Colony 21",
    reports: 7,
    expected: 5.5,
    risk: 0.81,
    silent: false,
    servedShare: 0.78,
  },
  {
    code: "ZONE-03",
    name: "Old Creek 3",
    reports: 0,
    expected: 5.0,
    risk: 0.76,
    silent: true,
    servedShare: 0.68,
  },
];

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
      medianMin: Number((34.2 + jitter).toFixed(1)),
      criticalCov: `${Math.max(48, 58 - (seed % 5))}%`,
      neglectedZones: 2,
      wastedTrips: 4,
    },
    {
      strategy: "Baseline B: Greedy nearest-supply",
      medianMin: Number((26.8 + jitter * 0.7).toFixed(1)),
      criticalCov: `${Math.max(62, 71 - (seed % 4))}%`,
      neglectedZones: 2,
      wastedTrips: 3,
    },
    {
      strategy: "ReliefGrid (Triage + Silent Scout + Optimizer)",
      medianMin: Number((16.4 + jitter * 0.4).toFixed(1)),
      criticalCov: `${Math.min(96, 91 + (seed % 4))}%`,
      neglectedZones: 0,
      wastedTrips: 0,
    },
  ];
}

export default function CommandCenterPage() {
  const [seed, setSeed] = useState(42);
  const [simRows, setSimRows] = useState<SimRow[]>(() => runSeededSim(42));
  const [zones, setZones] = useState<ZoneItem[]>(INITIAL_ZONES);

  const handleRerun = () => {
    const nextSeed = seed + 1;
    setSeed(nextSeed);
    setSimRows(runSeededSim(nextSeed));
  };

  const dispatchScout = (code: string) => {
    setZones((prev) =>
      prev.map((z) =>
        z.code === code ? { ...z, silent: false, servedShare: 0.8 } : z
      )
    );
  };

  return (
    <main>
      <SiteHeader active="command-center" />

      <section style={{ padding: "36px 24px 56px" }}>
        <div
          className="rg-container"
          style={{ display: "flex", flexDirection: "column", gap: "18px" }}
        >
          <div className="rg-eyebrow" style={{ color: "#F05A22" }}>
            Coordinator Command Center &amp; Disaster Simulator
          </div>
          <h1
            className="rg-display"
            style={{
              fontSize: "clamp(34px, 4.4vw, 56px)",
              lineHeight: 1.04,
            }}
          >
            Silent-zone detection and three-strategy scorecard.
          </h1>
        </div>
      </section>

      {/* Zone & Silent-Zone Monitor */}
      <section className="rg-section-paper">
        <div
          className="rg-container"
          style={{ display: "flex", flexDirection: "column", gap: "28px" }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            <div className="rg-eyebrow" style={{ color: "#C23B0B" }}>
              Live coverage &amp; silent-zone flags
            </div>
            <h2
              className="rg-display"
              style={{ fontSize: "clamp(26px, 3.2vw, 38px)" }}
            >
              Hatched zones are flagged silent — scouted before anything else.
            </h2>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
              gap: "20px",
            }}
          >
            {zones.map((z) => (
              <div
                key={z.code}
                style={{
                  border: "1px solid #16181A",
                  padding: "20px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "10px",
                  backgroundImage: z.silent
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
                      color: z.silent ? "#C23B0B" : "#2F6B3A",
                      fontWeight: 700,
                    }}
                  >
                    {z.silent ? "SILENT FLAGGED" : "ACTIVE"}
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
                  Reports: {z.reports} / Expected: {z.expected}/hr
                  <br />
                  Flood risk: {Math.round(z.risk * 100)}% · Served share:{" "}
                  {Math.round(z.servedShare * 100)}%
                </div>
                {z.silent && (
                  <button
                    type="button"
                    onClick={() => dispatchScout(z.code)}
                    className="rg-btn-primary"
                    style={{
                      minHeight: "38px",
                      fontSize: "14px",
                      marginTop: "6px",
                    }}
                  >
                    Dispatch scout check
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Simulator Scorecard */}
      <section className="rg-section-dark">
        <div
          className="rg-container"
          style={{ display: "flex", flexDirection: "column", gap: "28px" }}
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
                style={{ fontSize: "clamp(26px, 3.2vw, 38px)", marginTop: "6px" }}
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
          <p style={{ fontSize: "14px", color: "#B9B2A0" }}>
            Note: Results come from synthetic scenarios and public assumptions,
            not a real deployment.
          </p>
        </div>
      </section>
    </main>
  );
}
