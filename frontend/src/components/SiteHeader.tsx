"use client";

import Link from "next/link";
import React, { useState } from "react";
import { ScoutCellMark } from "@/components/ScoutCellMark";

interface SiteHeaderProps {
  active?:
    | "home"
    | "report"
    | "volunteer"
    | "command-center"
    | "architecture"
    | "roadmap";
}

const NAV_ITEMS = [
  { href: "/report", label: "Report need", key: "report" },
  { href: "/volunteer", label: "Volunteer", key: "volunteer" },
  { href: "/command-center", label: "Command center", key: "command-center" },
  { href: "/architecture", label: "Architecture", key: "architecture" },
  { href: "/roadmap", label: "Roadmap", key: "roadmap" },
] as const;

export function SiteHeader({ active = "home" }: SiteHeaderProps) {
  const [open, setOpen] = useState(false);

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

        {/* Desktop nav */}
        <nav aria-label="Primary" className="rg-desktop-nav">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.key}
              href={item.href}
              className="rg-nav-link"
              style={active === item.key ? { color: "#F05A22" } : undefined}
            >
              {item.label}
            </Link>
          ))}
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
        </nav>
      )}
    </header>
  );
}
