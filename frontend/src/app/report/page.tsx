"use client";

import React, { useEffect, useState } from "react";
import { SiteHeader } from "@/components/SiteHeader";

interface QueuedReport {
  id: string;
  channel: "pwa" | "sms" | "whatsapp";
  text: string;
  zone: string;
  status: "queued_offline" | "synced_triaged";
  extractedNeed: string;
  urgency: "CRITICAL" | "HIGH" | "MEDIUM";
  createdAt: string;
}

const SAMPLES = [
  {
    label: "Hinglish",
    text: "paani bahut badh gaya hai, 12 log chhat par, 2 bacche",
  },
  {
    label: "Marathi",
    text: "छतावर 12 लोक आहेत, 2 मुले. बोट हवी आहे.",
  },
  {
    label: "English",
    text: "Elderly patient needs insulin and medical help near Bridge 4",
  },
];

function classifyPreview(text: string): {
  need: string;
  urgency: "CRITICAL" | "HIGH" | "MEDIUM";
} {
  const t = text.toLowerCase();
  if (
    t.includes("chhat") ||
    t.includes("roof") ||
    t.includes("बोट") ||
    t.includes("paani")
  ) {
    return { need: "Rescue / Boat", urgency: "CRITICAL" };
  }
  if (t.includes("insulin") || t.includes("medic") || t.includes("doctor")) {
    return { need: "Medical", urgency: "HIGH" };
  }
  return { need: "Food & Water", urgency: "MEDIUM" };
}

const STORAGE_KEY = "reliefgrid_offline_reports_v1";

export default function ReportPage() {
  const [channel, setChannel] = useState<"pwa" | "sms" | "whatsapp">("pwa");
  const [zone, setZone] = useState("ZONE-14");
  const [text, setText] = useState(SAMPLES[0].text);
  const [consent, setConsent] = useState(true);
  const [offlineSim, setOfflineSim] = useState(false);
  const [reports, setReports] = useState<QueuedReport[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as QueuedReport[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(reports));
    } catch {
      // ignore storage quota errors
    }
  }, [reports]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || !consent) return;
    const preview = classifyPreview(text);
    const entry: QueuedReport = {
      id: `REP-${Math.floor(1000 + Math.random() * 9000)}`,
      channel,
      text: text.trim(),
      zone,
      status: offlineSim ? "queued_offline" : "synced_triaged",
      extractedNeed: preview.need,
      urgency: preview.urgency,
      createdAt: new Date().toLocaleTimeString(),
    };
    setReports((prev) => [entry, ...prev]);
    setText("");
  };

  const syncAll = () => {
    setOfflineSim(false);
    setReports((prev) =>
      prev.map((r) => ({ ...r, status: "synced_triaged" }))
    );
  };

  return (
    <main>
      <SiteHeader active="report" />

      <section style={{ padding: "36px 24px 64px" }}>
        <div
          className="rg-container"
          style={{ display: "flex", flexDirection: "column", gap: "20px" }}
        >
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "12px",
            }}
          >
            <div className="rg-eyebrow" style={{ color: "#F05A22" }}>
              Citizen PWA / Offline-first intake
            </div>
            <button
              type="button"
              onClick={() => (offlineSim ? syncAll() : setOfflineSim(true))}
              className="rg-btn-secondary"
              style={{
                minHeight: "38px",
                padding: "0 14px",
                fontSize: "13px",
                borderColor: offlineSim ? "#F05A22" : "#5E584B",
                color: offlineSim ? "#F05A22" : "#F1EDE4",
              }}
            >
              {offlineSim
                ? "Offline mode ON — Click to reconnect & sync"
                : "Simulate offline drop"}
            </button>
          </div>

          <h1
            className="rg-display"
            style={{
              fontSize: "clamp(34px, 4.4vw, 56px)",
              lineHeight: 1.04,
            }}
          >
            Report a need. Works even when signal drops.
          </h1>
        </div>
      </section>

      <section className="rg-section-paper">
        <div
          className="rg-container"
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
            gap: "40px",
            alignItems: "start",
          }}
        >
          {/* Intake form */}
          <form
            onSubmit={handleSubmit}
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "18px",
              border: "1px solid #5E584B",
              padding: "24px",
            }}
          >
            <div className="rg-eyebrow" style={{ color: "#C23B0B" }}>
              01 / Submit report
            </div>

            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              {SAMPLES.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => setText(s.text)}
                  style={{
                    padding: "6px 12px",
                    fontSize: "12px",
                    fontFamily: "var(--font-mono), monospace",
                    background: "transparent",
                    border: "1px solid #5E584B",
                    color: "#16181A",
                    cursor: "pointer",
                  }}
                >
                  Sample: {s.label}
                </button>
              ))}
            </div>

            <label style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              <span className="rg-eyebrow" style={{ fontSize: "12px", color: "#5E584B" }}>
                Channel
              </span>
              <select
                value={channel}
                onChange={(e) =>
                  setChannel(e.target.value as "pwa" | "sms" | "whatsapp")
                }
                style={{
                  padding: "10px 12px",
                  fontSize: "15px",
                  background: "#F1EDE4",
                  border: "1px solid #16181A",
                  color: "#16181A",
                }}
              >
                <option value="pwa">Offline PWA</option>
                <option value="whatsapp">WhatsApp</option>
                <option value="sms">SMS Fallback</option>
              </select>
            </label>

            <label style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              <span className="rg-eyebrow" style={{ fontSize: "12px", color: "#5E584B" }}>
                Zone
              </span>
              <select
                value={zone}
                onChange={(e) => setZone(e.target.value)}
                style={{
                  padding: "10px 12px",
                  fontSize: "15px",
                  background: "#F1EDE4",
                  border: "1px solid #16181A",
                  color: "#16181A",
                }}
              >
                <option value="ZONE-14">ZONE-14 — Riverside Ward 14</option>
                <option value="ZONE-07">ZONE-07 — East Embankment 7</option>
                <option value="ZONE-21">ZONE-21 — Lowland Colony 21</option>
              </select>
            </label>

            <label style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              <span className="rg-eyebrow" style={{ fontSize: "12px", color: "#5E584B" }}>
                Message (Hindi, Marathi, English, or mixed)
              </span>
              <textarea
                rows={4}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Describe people, location landmark, and urgent need..."
                style={{
                  padding: "12px",
                  fontSize: "16px",
                  lineHeight: 1.5,
                  background: "#F1EDE4",
                  border: "1px solid #16181A",
                  color: "#16181A",
                  fontFamily: "inherit",
                }}
              />
            </label>

            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: "10px",
                fontSize: "14px",
              }}
            >
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
              />
              Consent granted to share location and need details for dispatch.
            </label>

            <button
              type="submit"
              className="rg-btn-primary"
              disabled={!consent || !text.trim()}
            >
              {offlineSim ? "Queue report offline" : "Send report"}
            </button>
          </form>

          {/* Status tracker */}
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <div className="rg-eyebrow" style={{ color: "#C23B0B" }}>
              02 / Status tracker ({reports.length})
            </div>
            {reports.length === 0 ? (
              <div
                style={{
                  border: "1px dashed #5E584B",
                  padding: "24px",
                  color: "#5E584B",
                  fontSize: "15px",
                }}
              >
                No reports submitted yet. Try toggling offline mode, submitting a
                message, and reconnecting.
              </div>
            ) : (
              reports.map((r) => (
                <div
                  key={r.id}
                  style={{
                    border: "1px solid #16181A",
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
                      textTransform: "uppercase",
                    }}
                  >
                    <span>
                      {r.id} / {r.zone} / {r.channel}
                    </span>
                    <span
                      style={{
                        color:
                          r.status === "queued_offline" ? "#C23B0B" : "#2F6B3A",
                        fontWeight: 700,
                      }}
                    >
                      {r.status === "queued_offline"
                        ? "QUEUED OFFLINE"
                        : "SYNCED & TRIAGED"}
                    </span>
                  </div>
                  <div style={{ fontSize: "16px", lineHeight: 1.45 }}>
                    {r.text}
                  </div>
                  <div
                    style={{
                      fontFamily: "var(--font-mono), monospace",
                      fontSize: "12px",
                      color: "#5E584B",
                    }}
                  >
                    Extracted: {r.extractedNeed} · Urgency: {r.urgency} ·{" "}
                    {r.createdAt}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
