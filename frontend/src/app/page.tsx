import Link from "next/link";
import React from "react";
import { ScoutCellMark } from "@/components/ScoutCellMark";
import { ScoutGridStage } from "@/components/ScoutGridStage";
import { SiteHeader } from "@/components/SiteHeader";

const STAGES = [
  {
    num: "01",
    title: "Intake",
    body: "App, SMS or WhatsApp. Text, voice or photo. Offline-first, so reports queue when the signal drops and send when it returns.",
  },
  {
    num: "02",
    title: "Triage",
    body: "Need, headcount and urgency pulled out of Hindi, Marathi and English. Duplicates merged. Low credibility goes to a human, never to the bin.",
  },
  {
    num: "03",
    title: "Optimise",
    body: "Supplies, vehicles and volunteers matched under real limits: capacity, skills, shifts and closed roads. Critical needs weigh more.",
  },
  {
    num: "04",
    title: "Dispatch",
    body: "Volunteers are messaged. No answer means reassignment. An overdue critical need goes to a coordinator with the options considered.",
  },
];

export default function HomePage() {
  return (
    <main>
      {/* Navigation */}
      <SiteHeader active="home" />

      {/* Hero */}
      <section id="top" className="rg-hero-compact">
        <div
          className="rg-container"
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: "36px 48px",
          }}
        >
          <div
            style={{
              flex: "1 1 300px",
              minWidth: 0,
              display: "flex",
              flexDirection: "column",
              gap: "24px",
            }}
          >
            <div className="rg-eyebrow" style={{ color: "#F05A22" }}>
              Disaster response, coordinated
            </div>
            <h1
              className="rg-display"
              style={{
                fontSize: "clamp(44px, 6.4vw, 92px)",
                lineHeight: 0.98,
              }}
            >
              Help, in order of need.
            </h1>
            <p
              style={{
                fontSize: "20px",
                lineHeight: 1.5,
                color: "#B9B2A0",
                maxWidth: "520px",
              }}
            >
              Reports arrive as WhatsApp forwards, calls and posts. ReliefGrid
              checks them, merges the duplicates, and sends the right boat,
              truck or volunteer. Then it follows up until delivery is
              confirmed.
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "12px", alignItems: "center" }}>
              <Link href="/report" className="rg-btn-primary">
                I Need Help
              </Link>
              <Link href="/volunteer" className="rg-btn-secondary">
                Volunteer
              </Link>
              <Link
                href="/command-center"
                style={{
                  padding: "10px 6px",
                  fontFamily: "var(--font-mono), monospace",
                  fontSize: "13px",
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                  color: "#B9B2A0",
                }}
              >
                Command Center →
              </Link>
            </div>
          </div>

          <ScoutGridStage />
        </div>
      </section>

      {/* Four-stage pipeline */}
      <section id="how" className="rg-section-paper">
        <div
          className="rg-container"
          style={{ display: "flex", flexDirection: "column", gap: "40px" }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "12px",
              maxWidth: "760px",
            }}
          >
            <div className="rg-eyebrow" style={{ color: "#C23B0B" }}>
              How a report becomes help
            </div>
            <h2
              className="rg-display"
              style={{
                fontSize: "clamp(32px, 4vw, 52px)",
                letterSpacing: "-0.025em",
                lineHeight: 1.05,
              }}
            >
              Four stages. One optimiser deciding who goes where.
            </h2>
          </div>

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "32px 24px",
            }}
          >
            {STAGES.map((stage) => (
              <div
                key={stage.num}
                style={{
                  flex: "1 1 240px",
                  minWidth: 0,
                  borderTop: "3px solid #16181A",
                  paddingTop: "16px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "10px",
                }}
              >
                <span
                  style={{
                    fontFamily: "var(--font-mono), monospace",
                    fontSize: "14px",
                    color: "#5E584B",
                  }}
                >
                  {stage.num}
                </span>
                <h3
                  className="rg-display"
                  style={{
                    fontSize: "26px",
                    letterSpacing: "-0.02em",
                  }}
                >
                  {stage.title}
                </h3>
                <p style={{ fontSize: "16px", lineHeight: 1.5 }}>{stage.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Silent zones */}
      <section id="silent" className="rg-section-dark">
        <div
          className="rg-container"
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: "56px",
          }}
        >
          <ScoutCellMark
            size={240}
            variant="dark"
            label="The ReliefGrid mark: eight reporting cells and one silent cell with a scout dot"
          />

          <div
            style={{
              flex: "1 1 380px",
              minWidth: 0,
              display: "flex",
              flexDirection: "column",
              gap: "20px",
              maxWidth: "680px",
            }}
          >
            <div className="rg-eyebrow" style={{ color: "#F05A22" }}>
              Silent zones
            </div>
            <h2
              className="rg-display"
              style={{
                fontSize: "clamp(32px, 4vw, 52px)",
                letterSpacing: "-0.025em",
                lineHeight: 1.05,
              }}
            >
              The areas that cannot call are the ones that need you first.
            </h2>
            <p
              style={{
                fontSize: "18px",
                lineHeight: 1.55,
                color: "#B9B2A0",
              }}
            >
              A power cut, no signal or a dead phone means no report. Most tools
              serve those places last, or never. ReliefGrid estimates how many
              reports each zone should have sent. When the count falls far
              short, it flags a suspected silent zone and sends scouts before
              anything else.
            </p>
            <p
              style={{
                fontSize: "18px",
                lineHeight: 1.55,
                color: "#B9B2A0",
              }}
            >
              An equity term sits inside the optimiser too, so well-connected
              areas do not absorb all the help.
            </p>
          </div>
        </div>
      </section>

      {/* Proof / Simulator */}
      <section
        id="proof"
        className="rg-section-paper"
        style={{ padding: "72px 24px" }}
      >
        <div
          className="rg-container"
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "32px 56px",
            alignItems: "flex-start",
          }}
        >
          <div
            style={{
              flex: "1 1 320px",
              minWidth: 0,
              display: "flex",
              flexDirection: "column",
              gap: "12px",
            }}
          >
            <div className="rg-eyebrow" style={{ color: "#C23B0B" }}>
              Proof
            </div>
            <h2
              className="rg-display"
              style={{
                fontSize: "clamp(28px, 3.4vw, 44px)",
                letterSpacing: "-0.025em",
                lineHeight: 1.08,
              }}
            >
              Same flood, three strategies, one scorecard.
            </h2>
          </div>

          <div
            style={{
              flex: "1 1 420px",
              minWidth: 0,
              display: "flex",
              flexDirection: "column",
              gap: "14px",
              fontSize: "17px",
              lineHeight: 1.55,
            }}
          >
            <p>
              A built-in simulator replays one disaster under
              first-come-first-served dispatch, greedy nearest-supply, and
              ReliefGrid. It compares response time, critical-need coverage,
              neglected zones and wasted trips, across many seeded scenarios,
              not one lucky run.
            </p>
            <p style={{ color: "#5E584B" }}>
              Results come from synthetic scenarios and public data, not a real
              deployment. A pilot with a local volunteer group is the next test.
            </p>
          </div>
        </div>
      </section>

      {/* Footer CTA */}
      <footer style={{ padding: "88px 24px 56px" }}>
        <div
          className="rg-container"
          style={{ display: "flex", flexDirection: "column", gap: "56px" }}
        >
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "32px",
            }}
          >
            <div
              className="rg-display"
              style={{
                flex: "1 1 420px",
                minWidth: 0,
                fontSize: "clamp(32px, 4.6vw, 64px)",
                lineHeight: 1.02,
              }}
            >
              Built for coordinators, volunteers and the people waiting.
            </div>
            <a
              href="#top"
              className="rg-btn-primary"
              style={{
                minHeight: "52px",
                padding: "0 28px",
                fontSize: "18px",
              }}
            >
              Request a demo
            </a>
          </div>

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              gap: "12px",
              borderTop: "1px solid #5E584B",
              paddingTop: "20px",
              fontFamily: "var(--font-mono), monospace",
              fontSize: "12px",
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              color: "#B9B2A0",
            }}
          >
            <span>ReliefGrid / Help, in order of need</span>
            <div style={{ display: "flex", gap: "20px", flexWrap: "wrap" }}>
              <Link href="/architecture">Architecture</Link>
              <Link href="/roadmap">Roadmap</Link>
            </div>
          </div>
        </div>
      </footer>
    </main>
  );
}
