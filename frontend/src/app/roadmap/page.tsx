import React from "react";
import { SiteHeader } from "@/components/SiteHeader";

const PHASES = [
  {
    weeks: "Weeks 1–2",
    title: "Foundations",
    items: "Auth, 5-role RBAC, PostGIS schema, report intake, first CI pipeline",
  },
  {
    weeks: "Weeks 3–4",
    title: "AI triage",
    items: "Multilingual extraction, geo-time deduplication, credibility scoring, scenario generator",
  },
  {
    weeks: "Weeks 5–6",
    title: "Optimization & dispatch",
    items: "Capacitated routing & matching, task lifecycle with timers, messaging & escalation",
  },
  {
    weeks: "Weeks 7–8",
    title: "Command center & PWA",
    items: "Live coordinator board, silent-zone flags, volunteer task feed, offline PWA sync",
  },
  {
    weeks: "Weeks 9–10",
    title: "Evaluation & polish",
    items: "20-seed simulator benchmarks, grounded situation reports, mobile polish & demo",
  },
];

const RISKS = [
  {
    risk: "Scope grows beyond ten weeks",
    level: "HIGH",
    mitigation: "Freeze the 6 core scope items; treat extras as stretch goals.",
  },
  {
    risk: "No real Indian-language disaster data",
    level: "HIGH",
    mitigation: "Seeded synthetic generator + small hand-labelled test set, stated honestly.",
  },
  {
    risk: "Solver too slow under load",
    level: "MEDIUM",
    mitigation: "Rolling horizon, time budget per run, greedy fallback behind feature flag.",
  },
  {
    risk: "LLM cost or rate limits",
    level: "MEDIUM",
    mitigation: "Cache results, batch calls, smaller extraction model + rule fallback.",
  },
];

export default function RoadmapPage() {
  return (
    <main>
      <SiteHeader active="roadmap" />

      <section className="rg-hero-compact">
        <div
          className="rg-container"
          style={{ display: "flex", flexDirection: "column", gap: "18px" }}
        >
          <div className="rg-eyebrow" style={{ color: "#F05A22" }}>
            Module 4 / Roadmap, deliverables &amp; risk management
          </div>
          <h1
            className="rg-display"
            style={{
              fontSize: "clamp(32px, 4.4vw, 58px)",
              lineHeight: 1.04,
            }}
          >
            Five phases over ten weeks. Three gates.
          </h1>
        </div>
      </section>

      <section className="rg-section-paper">
        <div
          className="rg-container"
          style={{ display: "flex", flexDirection: "column", gap: "28px" }}
        >
          <div className="rg-eyebrow" style={{ color: "#C23B0B" }}>
            10-Week Build Plan (CI/CD W1–10 · Simulator W3–10)
          </div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: "20px",
            }}
          >
            {PHASES.map((p) => (
              <div
                key={p.weeks}
                style={{
                  borderTop: "3px solid #16181A",
                  paddingTop: "14px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "8px",
                }}
              >
                <span
                  className="rg-eyebrow"
                  style={{ fontSize: "12px", color: "#C23B0B" }}
                >
                  {p.weeks}
                </span>
                <h2 className="rg-display" style={{ fontSize: "21px" }}>
                  {p.title}
                </h2>
                <p style={{ fontSize: "15px", lineHeight: 1.45 }}>{p.items}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="rg-section-dark">
        <div
          className="rg-container"
          style={{ display: "flex", flexDirection: "column", gap: "28px" }}
        >
          <div className="rg-eyebrow" style={{ color: "#F05A22" }}>
            Core Risk Mitigations
          </div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
              gap: "20px",
            }}
          >
            {RISKS.map((r) => (
              <div
                key={r.risk}
                style={{
                  border: "1px solid #5E584B",
                  padding: "20px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "8px",
                }}
              >
                <span
                  className="rg-eyebrow"
                  style={{ fontSize: "11px", color: "#F05A22" }}
                >
                  Likelihood: {r.level}
                </span>
                <h3 className="rg-display" style={{ fontSize: "19px" }}>
                  {r.risk}
                </h3>
                <p
                  style={{
                    fontSize: "15px",
                    lineHeight: 1.45,
                    color: "#B9B2A0",
                  }}
                >
                  {r.mitigation}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
