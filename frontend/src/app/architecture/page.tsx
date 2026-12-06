import Link from "next/link";
import React from "react";
import { ScoutCellMark } from "@/components/ScoutCellMark";

const ROLES = [
  {
    id: "citizen",
    name: "Citizen",
    does: "Reports a need by app, SMS or WhatsApp and tracks its status",
    screens: "Report form, status tracker",
  },
  {
    id: "volunteer",
    name: "Volunteer",
    does: "Receives tasks, navigates, confirms delivery",
    screens: "Task feed, route view, confirmation",
  },
  {
    id: "ngo_manager",
    name: "NGO / warehouse manager",
    does: "Registers stock and vehicles, approves dispatches",
    screens: "Inventory, requests, dispatch queue",
  },
  {
    id: "coordinator",
    name: "Government coordinator",
    does: "Monitors the whole operation, handles escalations",
    screens: "Command center, exception queue, reports",
  },
  {
    id: "admin",
    name: "Admin",
    does: "Manages users, data sources and configuration",
    screens: "Admin console",
  },
];

const PHASES = [
  {
    num: "PHASE 01",
    title: "Before the disaster (Preparedness)",
    points: [
      "NGOs and warehouses register stock, vehicles and volunteers with skills.",
      "Forecasting ranks wards and villages by flood or cyclone risk and road-cutoff exposure.",
      "The optimizer suggests where to pre-position supplies and boats.",
    ],
  },
  {
    num: "PHASE 02",
    title: "During the disaster (Response)",
    points: [
      "Intake via offline PWA, SMS or WhatsApp (text, voice note or photo).",
      "AI triage extracts need type, headcount, urgency and location; merges duplicates; scores credibility.",
      "Low-credibility reports go to human verification; verified needs flow to optimization, dispatch and confirmation.",
    ],
  },
  {
    num: "PHASE 03",
    title: "After the disaster (Review)",
    points: [
      "Automatic situation reports generated from verified database queries.",
      "Anonymized public ledger of what was delivered where.",
      "Learning loop comparing predicted vs. actual demand to improve the next forecast.",
    ],
  },
];

const MODULES = [
  {
    name: "Intake service",
    stage: "01 Intake",
    responsibility:
      "Accepts app, SMS and WhatsApp reports, stores raw text, audio and photos, assigns consent and location.",
    data: "Report, media",
  },
  {
    name: "Triage service",
    stage: "02 AI triage",
    responsibility:
      "Transcribes, extracts structured fields, deduplicates, screens for prompt injection, scores credibility.",
    data: "Need, cluster, score",
  },
  {
    name: "Resource registry",
    stage: "Shared",
    responsibility:
      "Tracks warehouses, stock, vehicles and volunteers with skills and availability.",
    data: "Warehouse, stock item, vehicle, volunteer",
  },
  {
    name: "Optimization service",
    stage: "03 Optimization",
    responsibility:
      "Builds the travel-time matrix, solves the allocation, re-plans on events and road closures.",
    data: "Plan, route, road status",
  },
  {
    name: "Dispatch engine",
    stage: "04 Dispatch",
    responsibility:
      "Runs the task lifecycle with timers, messaging, automatic reassignment and escalation.",
    data: "Task, message log",
  },
  {
    name: "Command center API",
    stage: "Supervisory",
    responsibility:
      "Streams live map data, coverage gaps, silent-zone flags, exception queue and coordinator overrides.",
    data: "Zone, gap, override",
  },
  {
    name: "Simulator",
    stage: "Evaluation",
    responsibility:
      "Generates seeded scenarios, replays them under FCFS, greedy and ReliefGrid, records metrics.",
    data: "Scenario, run, metric",
  },
  {
    name: "Admin and audit",
    stage: "Governance",
    responsibility:
      "Manages users, roles, data sources, configuration and an append-only decision log.",
    data: "User, role, audit event",
  },
];

export default function ArchitecturePage() {
  return (
    <main>
      {/* Header */}
      <header style={{ padding: "0 24px" }}>
        <div
          className="rg-container"
          style={{
            padding: "20px 0",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "16px",
          }}
        >
          <Link
            href="/"
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
              color: "#F1EDE4",
            }}
          >
            <ScoutCellMark size={34} variant="dark" />
            <span
              className="rg-display"
              style={{
                fontSize: "24px",
                letterSpacing: "-0.02em",
                lineHeight: 1,
              }}
            >
              ReliefGrid
            </span>
          </Link>

          <nav
            aria-label="Primary"
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              gap: "8px 28px",
            }}
          >
            <Link href="/#how" className="rg-nav-link">
              How it works
            </Link>
            <Link href="/#silent" className="rg-nav-link">
              Silent zones
            </Link>
            <Link href="/#proof" className="rg-nav-link">
              Proof
            </Link>
            <Link
              href="/architecture"
              className="rg-nav-link"
              style={{ color: "#F05A22" }}
            >
              Architecture
            </Link>
          </nav>
        </div>
      </header>

      {/* Module 1 Hero */}
      <section style={{ padding: "48px 24px 72px" }}>
        <div
          className="rg-container"
          style={{ display: "flex", flexDirection: "column", gap: "20px" }}
        >
          <div className="rg-eyebrow" style={{ color: "#F05A22" }}>
            Module 1 / Project foundation &amp; system architecture
          </div>
          <h1
            className="rg-display"
            style={{
              fontSize: "clamp(38px, 5vw, 68px)",
              lineHeight: 1.02,
              maxWidth: "880px",
            }}
          >
            Coordination, not supply, is the bottleneck.
          </h1>
          <p
            style={{
              fontSize: "19px",
              lineHeight: 1.55,
              color: "#B9B2A0",
              maxWidth: "700px",
            }}
          >
            ReliefGrid starts as a FastAPI modular monolith backed by PostgreSQL
            with PostGIS, Redis queues, and an offline-first Next.js PWA. Every
            report moves left-to-right through four pipeline stages while
            coordinators monitor and override from above.
          </p>
        </div>
      </section>

      {/* 5 User Roles */}
      <section className="rg-section-paper">
        <div
          className="rg-container"
          style={{ display: "flex", flexDirection: "column", gap: "32px" }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <div className="rg-eyebrow" style={{ color: "#C23B0B" }}>
              Users &amp; RBAC
            </div>
            <h2
              className="rg-display"
              style={{
                fontSize: "clamp(28px, 3.6vw, 44px)",
                lineHeight: 1.08,
              }}
            >
              Five roles with scoped permissions.
            </h2>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: "20px",
            }}
          >
            {ROLES.map((r) => (
              <div
                key={r.id}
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
                  style={{ fontSize: "12px", color: "#5E584B" }}
                >
                  {r.id}
                </span>
                <h3
                  className="rg-display"
                  style={{ fontSize: "22px", letterSpacing: "-0.02em" }}
                >
                  {r.name}
                </h3>
                <p style={{ fontSize: "15px", lineHeight: 1.45 }}>{r.does}</p>
                <div
                  style={{
                    fontFamily: "var(--font-mono), monospace",
                    fontSize: "12px",
                    color: "#C23B0B",
                    marginTop: "auto",
                    paddingTop: "6px",
                  }}
                >
                  Screens: {r.screens}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3 Phases */}
      <section className="rg-section-dark">
        <div
          className="rg-container"
          style={{ display: "flex", flexDirection: "column", gap: "32px" }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <div className="rg-eyebrow" style={{ color: "#F05A22" }}>
              Workflow
            </div>
            <h2
              className="rg-display"
              style={{
                fontSize: "clamp(28px, 3.6vw, 44px)",
                lineHeight: 1.08,
              }}
            >
              Three phases around every disaster.
            </h2>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
              gap: "24px",
            }}
          >
            {PHASES.map((p) => (
              <div
                key={p.num}
                style={{
                  border: "1px solid #5E584B",
                  padding: "24px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "12px",
                }}
              >
                <span
                  className="rg-eyebrow"
                  style={{ fontSize: "12px", color: "#F05A22" }}
                >
                  {p.num}
                </span>
                <h3
                  className="rg-display"
                  style={{ fontSize: "22px", letterSpacing: "-0.02em" }}
                >
                  {p.title}
                </h3>
                <ul
                  style={{
                    paddingLeft: "18px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "8px",
                    fontSize: "15px",
                    lineHeight: 1.5,
                    color: "#B9B2A0",
                  }}
                >
                  {p.points.map((pt, i) => (
                    <li key={i}>{pt}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 8 Core Modules */}
      <section className="rg-section-paper">
        <div
          className="rg-container"
          style={{ display: "flex", flexDirection: "column", gap: "32px" }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <div className="rg-eyebrow" style={{ color: "#C23B0B" }}>
              Core modules
            </div>
            <h2
              className="rg-display"
              style={{
                fontSize: "clamp(28px, 3.6vw, 44px)",
                lineHeight: 1.08,
              }}
            >
              Eight service boundaries in the modular monolith.
            </h2>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
              gap: "20px",
            }}
          >
            {MODULES.map((m) => (
              <div
                key={m.name}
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
                  style={{ fontSize: "12px", color: "#C23B0B" }}
                >
                  {m.stage}
                </span>
                <h3
                  className="rg-display"
                  style={{ fontSize: "20px", letterSpacing: "-0.02em" }}
                >
                  {m.name}
                </h3>
                <p style={{ fontSize: "15px", lineHeight: 1.45 }}>
                  {m.responsibility}
                </p>
                <div
                  style={{
                    fontFamily: "var(--font-mono), monospace",
                    fontSize: "12px",
                    color: "#5E584B",
                    marginTop: "auto",
                    paddingTop: "8px",
                  }}
                >
                  Data: {m.data}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
