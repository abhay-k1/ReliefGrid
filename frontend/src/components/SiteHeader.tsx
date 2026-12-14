"use client";

import Link from "next/link";
import React, { useState, useSyncExternalStore } from "react";
import { ScoutCellMark } from "@/components/ScoutCellMark";
import {
  ROLE_META,
  getServerSessionSnapshot,
  isAdminRole,
  loadSession,
  saveSession,
  subscribeAuthChanges,
} from "@/lib/authStore";

interface SiteHeaderProps {
  active?:
    | "home"
    | "report"
    | "volunteer"
    | "command-center"
    | "admin"
    | "architecture"
    | "roadmap";
}

const NAV_ITEMS = [
  { href: "/report", label: "Need Help", key: "report" },
  { href: "/volunteer", label: "Volunteer", key: "volunteer" },
  { href: "/command-center", label: "Command", key: "command-center" },
  { href: "/admin", label: "Admin", key: "admin" },
] as const;

export function SiteHeader({ active = "home" }: SiteHeaderProps) {
  const [open, setOpen] = useState(false);
  const session = useSyncExternalStore(
    subscribeAuthChanges,
    loadSession,
    getServerSessionSnapshot
  );

  const adminActive = isAdminRole(session?.role);

  return (
    <header style={{ padding: "0 16px", borderBottom: "1px solid #22262A" }}>
      <div
        className="rg-container"
        style={{
          padding: "14px 0",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "12px",
        }}
      >
        <Link
          href="/"
          onClick={() => setOpen(false)}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "10px",
            color: "#F1EDE4",
            minHeight: "44px",
          }}
        >
          <ScoutCellMark size={30} variant="dark" />
          <span
            className="rg-display"
            style={{
              fontSize: "22px",
              letterSpacing: "-0.02em",
              lineHeight: 1,
            }}
          >
            ReliefGrid
          </span>
        </Link>

        {/* Desktop nav: operational tabs + role status badge */}
        <nav aria-label="Primary" className="rg-desktop-nav">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.key}
              href={item.href}
              className="rg-nav-link"
              style={
                active === item.key
                  ? { color: "#F05A22", fontWeight: 700 }
                  : undefined
              }
            >
              {item.label}
            </Link>
          ))}
          {session ? (
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <Link
                href="/admin"
                title={`Signed in as ${session.email} (${ROLE_META[session.role].tier})`}
                style={{
                  padding: "4px 8px",
                  fontSize: "11px",
                  fontFamily: "var(--font-mono), monospace",
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                  borderRadius: "2px",
                  background: adminActive ? "#F05A22" : "#22262A",
                  color: adminActive ? "#16181A" : "#F1EDE4",
                  fontWeight: adminActive ? 700 : 500,
                  border: adminActive ? "1px solid #F05A22" : "1px solid #5E584B",
                  whiteSpace: "nowrap",
                }}
              >
                {adminActive
                  ? "ADMIN"
                  : `USER · ${ROLE_META[session.role].label.toUpperCase()}`}
              </Link>
              <button
                type="button"
                onClick={() => saveSession(null)}
                style={{
                  background: "transparent",
                  border: "none",
                  color: "#B9B2A0",
                  fontSize: "12px",
                  fontFamily: "var(--font-mono), monospace",
                  cursor: "pointer",
                  padding: "4px",
                }}
              >
                Sign out
              </button>
            </div>
          ) : (
            <Link
              href="/admin"
              style={{
                padding: "5px 10px",
                fontSize: "11px",
                fontFamily: "var(--font-mono), monospace",
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                borderRadius: "2px",
                border: "1px solid #5E584B",
                color: "#F1EDE4",
                whiteSpace: "nowrap",
              }}
            >
              Sign In
            </Link>
          )}
        </nav>

        {/* Mobile menu toggle */}
        <button
          type="button"
          className="rg-mobile-toggle"
          aria-expanded={open}
          aria-label={open ? "Close navigation menu" : "Open navigation menu"}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? "Close" : "Menu"}
        </button>
      </div>

      {/* Mobile drawer */}
      {open && (
        <nav aria-label="Mobile navigation" className="rg-mobile-drawer">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.key}
              href={item.href}
              onClick={() => setOpen(false)}
              className="rg-mobile-nav-link"
              style={active === item.key ? { color: "#F05A22" } : undefined}
            >
              {item.label}
            </Link>
          ))}
          {session && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                paddingTop: "12px",
                fontSize: "13px",
                fontFamily: "var(--font-mono), monospace",
              }}
            >
              <span style={{ color: adminActive ? "#F05A22" : "#B9B2A0" }}>
                {adminActive ? "ADMIN" : `USER · ${ROLE_META[session.role].label}`} ({session.email})
              </span>
              <button
                type="button"
                onClick={() => {
                  saveSession(null);
                  setOpen(false);
                }}
                style={{
                  background: "transparent",
                  border: "1px solid #5E584B",
                  color: "#F1EDE4",
                  padding: "4px 10px",
                  cursor: "pointer",
                }}
              >
                Sign out
              </button>
            </div>
          )}
        </nav>
      )}
    </header>
  );
}
