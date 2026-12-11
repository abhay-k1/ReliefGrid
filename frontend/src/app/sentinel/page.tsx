"use client";

import React, { useState } from "react";
import { SiteHeader } from "@/components/SiteHeader";

interface SentinelAlert {
  id: string;
  title: string;
  zoneCode: string;
  radiusKm: number;
  severity: "advisory" | "warning" | "emergency";
  messageEn: string;
  messageHi: string;
  messageMr: string;
  status: "draft" | "published" | "cancelled";
  channels: string[];
  createdAt: string;
}

export default function SentinelPage() {
  const [zoneCode, setZoneCode] = useState("CHD-IRA");
  const [radiusKm, setRadiusKm] = useState(12);
  const [severity, setSeverity] = useState<"advisory" | "warning" | "emergency">("warning");
  const [title, setTitle] = useState("Irai River Flood Warning — Chandrapur");
  const [messageEn, setMessageEn] = useState(
    "Move to higher ground immediately. Avoid flooded bridges near Irai River."
  );
  const [messageMr, setMessageMr] = useState(
    "इरई नदीजवळील नागरिकांनी त्वरित उंच ठिकाणी जावे. पूरग्रस्त पूल ओलांडू नये."
  );
  const [messageHi, setMessageHi] = useState(
    "इरई नदी के पास के निवासी तुरंत ऊंचे स्थान पर जाएं।"
  );
  const [alerts, setAlerts] = useState<SentinelAlert[]>([]);

  const handleCreateDraft = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !messageEn.trim()) return;
    const item: SentinelAlert = {
      id: `SEN-${101 + alerts.length}`,
      title: title.trim(),
      zoneCode,
      radiusKm,
      severity,
      messageEn: messageEn.trim(),
      messageHi: messageHi.trim(),
      messageMr: messageMr.trim(),
      status: "draft",
      channels: ["PWA Push", "SMS Gateway", "Simulated Cell Broadcast (Prototype)"],
      createdAt: new Date().toLocaleTimeString(),
    };
    setAlerts((prev) => [item, ...prev]);
  };

  const updateAlertStatus = (id: string, status: "published" | "cancelled") => {
    setAlerts((prev) => prev.map((a) => (a.id === id ? { ...a, status } : a)));
  };

  return (
    <main>
      <SiteHeader active="command-center" />

      <section className="rg-hero-compact">
        <div className="rg-container" style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          <div className="rg-eyebrow" style={{ color: "#F05A22" }}>
            ReliefGrid Sentinel · Geo-Targeted Emergency Warnings
          </div>
          <h1 className="rg-display" style={{ fontSize: "clamp(30px, 4.2vw, 52px)", lineHeight: 1.04 }}>
            Compose, authorize, and broadcast regional alerts.
          </h1>
          <p style={{ fontSize: "15px", color: "#B9B2A0", maxWidth: "740px", lineHeight: 1.5 }}>
            Note: Real telecom Cell Broadcast to unregistered mobile handsets requires authorized government/telecom integration and is clearly separated as a simulated prototype channel here.
          </p>
        </div>
      </section>

      <section className="rg-section-paper">
        <div
          className="rg-container"
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
            gap: "32px",
            alignItems: "start",
          }}
        >
          <form
            onSubmit={handleCreateDraft}
            style={{
              border: "1px solid #16181A",
              padding: "20px",
              display: "flex",
              flexDirection: "column",
              gap: "14px",
            }}
          >
            <div className="rg-eyebrow" style={{ color: "#C23B0B" }}>
              01 / Create Geo-Targeted Alert Draft
            </div>

            <label style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
              <span className="rg-eyebrow" style={{ fontSize: "11px", color: "#5E584B" }}>
                Target Zone &amp; Radius ({radiusKm} km)
              </span>
              <select
                value={zoneCode}
                onChange={(e) => setZoneCode(e.target.value)}
                style={{ padding: "10px", background: "#F1EDE4", border: "1px solid #16181A" }}
              >
                <option value="CHD-IRA">CHD-IRA · Irai River Ward, Chandrapur</option>
                <option value="NGP-AMB">NGP-AMB · Ambazari Basin, Nagpur</option>
                <option value="NGP-KMP">NGP-KMP · Kamptee, Nagpur</option>
                <option value="WRD-HGN">WRD-HGN · Hinganghat, Wardha</option>
                <option value="GAD-GAD">GAD-GAD · Gadchiroli</option>
              </select>
              <input
                type="range"
                min={2}
                max={50}
                value={radiusKm}
                onChange={(e) => setRadiusKm(Number(e.target.value))}
              />
            </label>

            <label style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
              <span className="rg-eyebrow" style={{ fontSize: "11px", color: "#5E584B" }}>
                Severity
              </span>
              <select
                value={severity}
                onChange={(e) => setSeverity(e.target.value as "advisory" | "warning" | "emergency")}
                style={{ padding: "10px", background: "#F1EDE4", border: "1px solid #16181A" }}
              >
                <option value="advisory">Advisory</option>
                <option value="warning">Warning</option>
                <option value="emergency">Emergency</option>
              </select>
            </label>

            <label style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
              <span className="rg-eyebrow" style={{ fontSize: "11px", color: "#5E584B" }}>
                Alert Title
              </span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                style={{ padding: "10px", background: "#F1EDE4", border: "1px solid #16181A" }}
              />
            </label>

            <label style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
              <span className="rg-eyebrow" style={{ fontSize: "11px", color: "#5E584B" }}>
                English Message
              </span>
              <textarea
                rows={2}
                value={messageEn}
                onChange={(e) => setMessageEn(e.target.value)}
                style={{ padding: "10px", background: "#F1EDE4", border: "1px solid #16181A" }}
              />
            </label>

            <label style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
              <span className="rg-eyebrow" style={{ fontSize: "11px", color: "#5E584B" }}>
                Marathi Message
              </span>
              <textarea
                rows={2}
                value={messageMr}
                onChange={(e) => setMessageMr(e.target.value)}
                style={{ padding: "10px", background: "#F1EDE4", border: "1px solid #16181A" }}
              />
            </label>

            <label style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
              <span className="rg-eyebrow" style={{ fontSize: "11px", color: "#5E584B" }}>
                Hindi Message
              </span>
              <textarea
                rows={2}
                value={messageHi}
                onChange={(e) => setMessageHi(e.target.value)}
                style={{ padding: "10px", background: "#F1EDE4", border: "1px solid #16181A" }}
              />
            </label>

            <button type="submit" className="rg-btn-primary">
              Create alert draft (Requires approval)
            </button>
          </form>

          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <div className="rg-eyebrow" style={{ color: "#C23B0B" }}>
              02 / Authorization &amp; Alert History ({alerts.length})
            </div>
            {alerts.length === 0 ? (
              <div style={{ border: "1px dashed #5E584B", padding: "20px", color: "#5E584B", fontSize: "15px" }}>
                Create an alert draft on the left to review, authorize, publish, or cancel a regional warning.
              </div>
            ) : (
              alerts.map((a) => (
                <div
                  key={a.id}
                  style={{
                    border: "1px solid #16181A",
                    padding: "16px",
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
                      {a.id} · {a.zoneCode} ({a.radiusKm} km)
                    </span>
                    <span style={{ fontWeight: 700, textTransform: "uppercase", color: a.status === "published" ? "#2F6B3A" : "#C23B0B" }}>
                      {a.status}
                    </span>
                  </div>
                  <strong style={{ fontSize: "18px" }}>{a.title}</strong>
                  <div style={{ fontSize: "14px", lineHeight: 1.45 }}>
                    <div><strong>EN:</strong> {a.messageEn}</div>
                    {a.messageMr && <div><strong>MR:</strong> {a.messageMr}</div>}
                    {a.messageHi && <div><strong>HI:</strong> {a.messageHi}</div>}
                  </div>
                  <div style={{ fontFamily: "var(--font-mono), monospace", fontSize: "11px", color: "#5E584B" }}>
                    Channels: {a.channels.join(" · ")}
                  </div>
                  <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                    {a.status === "draft" && (
                      <button
                        type="button"
                        onClick={() => updateAlertStatus(a.id, "published")}
                        className="rg-btn-primary"
                        style={{ minHeight: "38px", fontSize: "13px" }}
                      >
                        Authorize &amp; Publish
                      </button>
                    )}
                    {a.status !== "cancelled" && (
                      <button
                        type="button"
                        onClick={() => updateAlertStatus(a.id, "cancelled")}
                        className="rg-btn-paper-outline"
                        style={{ minHeight: "38px", fontSize: "13px" }}
                      >
                        Cancel / Expire
                      </button>
                    )}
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
