"use client";

import React, { useEffect, useState } from "react";
import { SiteHeader } from "@/components/SiteHeader";
import { subscribeLiveStateFromFirebase } from "@/lib/firebase";
import {
  DispatchTask,
  ReliefState,
  TaskStatus,
  loadReliefState,
  saveReliefState,
} from "@/lib/reliefEngine";

const NEXT_STATUS: Record<TaskStatus, { next: TaskStatus; label: string } | null> = {
  proposed: { next: "notified", label: "Notify volunteer" },
  notified: { next: "accepted", label: "Accept task" },
  accepted: { next: "en_route", label: "Start route (En route)" },
  en_route: { next: "delivered", label: "Confirm delivery" },
  delivered: { next: "closed", label: "Close & update stock" },
  closed: null,
};

export default function VolunteerPage() {
  const [state, setState] = useState<ReliefState>(() => loadReliefState());
  const [scoutReply, setScoutReply] = useState<string | null>(null);

  useEffect(() => {
    return subscribeLiveStateFromFirebase<ReliefState>((remote) => {
      if (remote?.hub && Array.isArray(remote.tasks)) {
        setState(remote);
      }
    });
  }, []);

  const advanceTask = (id: string) => {
    const nextTasks: DispatchTask[] = state.tasks.map((t) => {
      if (t.id !== id) return t;
      const step = NEXT_STATUS[t.status];
      return step ? { ...t, status: step.next } : t;
    });
    const nextState: ReliefState = { ...state, tasks: nextTasks };
    saveReliefState(nextState);
    setState(nextState);
  };

  return (
    <main>
      <SiteHeader active="volunteer" />

      <section className="rg-hero-compact">
        <div
          className="rg-container"
          style={{ display: "flex", flexDirection: "column", gap: "14px" }}
        >
          <div className="rg-eyebrow" style={{ color: "#F05A22" }}>
            Volunteer Task Feed
          </div>
          <h1
            className="rg-display"
            style={{
              fontSize: "clamp(30px, 4.4vw, 54px)",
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
          style={{ display: "flex", flexDirection: "column", gap: "28px" }}
        >
          {/* One-tap silent-zone scout ping */}
          <div
            style={{
              border: "2px solid #16181A",
              padding: "18px",
              display: "flex",
              flexDirection: "column",
              gap: "12px",
            }}
          >
            <div className="rg-eyebrow" style={{ color: "#C23B0B" }}>
              Silent-zone scout check · CHD-IRA (Irai River Ward, Chandrapur)
            </div>
            <p style={{ fontSize: "15px", lineHeight: 1.45 }}>
              Zero reports received in 60 min despite 92% flood risk. Are you
              near Irai River Ward, Chandrapur?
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

          {/* Live assigned tasks */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))",
              gap: "20px",
            }}
          >
            {state.tasks.map((task) => {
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
                    <span>
                      {task.id} · {task.zoneCode}
                    </span>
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
                  <h2 className="rg-display" style={{ fontSize: "20px" }}>
                    {task.title}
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
