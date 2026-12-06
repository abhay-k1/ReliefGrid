"use client";

import React, { useState } from "react";
import { SiteHeader } from "@/components/SiteHeader";

type TaskState =
  | "notified"
  | "accepted"
  | "en_route"
  | "delivered"
  | "closed";

interface VolunteerTask {
  id: string;
  zone: string;
  need: string;
  headcount: number;
  urgency: "CRITICAL" | "HIGH";
  vehicle: string;
  routeNote: string;
  status: TaskState;
}

const INITIAL_TASKS: VolunteerTask[] = [
  {
    id: "TASK-401",
    zone: "ZONE-14 · Riverside Ward 14",
    need: "Roof rescue (12 people, 2 children)",
    headcount: 12,
    urgency: "CRITICAL",
    vehicle: "Boat (RES-BOAT-1)",
    routeNote: "Main bridge flooded — take East Canal approach (14 min ETA).",
    status: "notified",
  },
  {
    id: "TASK-402",
    zone: "ZONE-21 · Lowland Colony 21",
    need: "Insulin & emergency medical kit",
    headcount: 3,
    urgency: "HIGH",
    vehicle: "Medical Van (RES-VAN-1)",
    routeNote: "NH-48 service lane clear — 11 min ETA.",
    status: "accepted",
  },
];

const NEXT_STATUS: Record<TaskState, { next: TaskState; label: string } | null> = {
  notified: { next: "accepted", label: "Accept task" },
  accepted: { next: "en_route", label: "Start route (En route)" },
  en_route: { next: "delivered", label: "Confirm delivery" },
  delivered: { next: "closed", label: "Close & update stock" },
  closed: null,
};

export default function VolunteerPage() {
  const [tasks, setTasks] = useState<VolunteerTask[]>(INITIAL_TASKS);
  const [scoutReply, setScoutReply] = useState<string | null>(null);

  const advanceTask = (id: string) => {
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t;
        const step = NEXT_STATUS[t.status];
        return step ? { ...t, status: step.next } : t;
      })
    );
  };

  return (
    <main>
      <SiteHeader active="volunteer" />

      <section className="rg-hero-compact">
        <div
          className="rg-container"
          style={{ display: "flex", flexDirection: "column", gap: "16px" }}
        >
          <div className="rg-eyebrow" style={{ color: "#F05A22" }}>
            Volunteer PWA / Task feed &amp; delivery confirmation
          </div>
          <h1
            className="rg-display"
            style={{
              fontSize: "clamp(32px, 4.4vw, 56px)",
              lineHeight: 1.04,
            }}
          >
            Accept, navigate, confirm delivery in one tap.
          </h1>
        </div>
      </section>

      <section className="rg-section-paper">
        <div
          className="rg-container"
          style={{ display: "flex", flexDirection: "column", gap: "32px" }}
        >
          {/* One-tap silent-zone scout ping */}
          <div
            style={{
              border: "2px solid #16181A",
              padding: "20px",
              display: "flex",
              flexDirection: "column",
              gap: "12px",
            }}
          >
            <div className="rg-eyebrow" style={{ color: "#C23B0B" }}>
              Silent-zone scout check · ZONE-07 (East Embankment 7)
            </div>
            <p style={{ fontSize: "16px", lineHeight: 1.45 }}>
              Zero reports received in 60 min despite 92% flood risk. Are you
              near East Embankment 7?
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
              {[
                { key: "safe", label: "Area safe" },
                { key: "need_help", label: "Need help here" },
                { key: "cannot_tell", label: "Cannot tell" },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setScoutReply(opt.label)}
                  className={
                    scoutReply === opt.label
                      ? "rg-btn-primary"
                      : "rg-btn-paper-outline"
                  }
                  style={{ minHeight: "44px", fontSize: "14px", padding: "0 16px" }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {scoutReply && (
              <div
                style={{
                  fontFamily: "var(--font-mono), monospace",
                  fontSize: "13px",
                  color: "#2F6B3A",
                  fontWeight: 700,
                }}
              >
                Scout reply logged: {scoutReply} — command center updated.
              </div>
            )}
          </div>

          {/* Assigned tasks */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))",
              gap: "20px",
            }}
          >
            {tasks.map((task) => {
              const step = NEXT_STATUS[task.status];
              return (
                <div
                  key={task.id}
                  style={{
                    border: "1px solid #16181A",
                    padding: "20px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "10px",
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
                    <span>{task.id}</span>
                    <span
                      style={{
                        color:
                          task.status === "closed" ? "#2F6B3A" : "#C23B0B",
                        fontWeight: 700,
                        textTransform: "uppercase",
                      }}
                    >
                      {task.status.replace("_", " ")}
                    </span>
                  </div>
                  <div
                    className="rg-eyebrow"
                    style={{ fontSize: "11px", color: "#5E584B" }}
                  >
                    {task.zone}
                  </div>
                  <h2 className="rg-display" style={{ fontSize: "21px" }}>
                    {task.need}
                  </h2>
                  <p style={{ fontSize: "15px", lineHeight: 1.45 }}>
                    <strong>Vehicle:</strong> {task.vehicle}
                    <br />
                    <strong>Route:</strong> {task.routeNote}
                  </p>
                  {step ? (
                    <button
                      type="button"
                      onClick={() => advanceTask(task.id)}
                      className="rg-btn-primary"
                      style={{ marginTop: "auto", width: "100%" }}
                    >
                      {step.label}
                    </button>
                  ) : (
                    <div
                      style={{
                        marginTop: "auto",
                        padding: "12px",
                        border: "1px solid #2F6B3A",
                        color: "#2F6B3A",
                        fontFamily: "var(--font-mono), monospace",
                        fontSize: "13px",
                        fontWeight: 700,
                        textAlign: "center",
                      }}
                    >
                      DELIVERY CONFIRMED &amp; STOCK UPDATED
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </main>
  );
}
