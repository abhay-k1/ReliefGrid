import Link from "next/link";
import React from "react";
import { ScoutCellMark } from "@/components/ScoutCellMark";

interface SiteHeaderProps {
  active?: "home" | "report" | "command-center" | "architecture";
}

export function SiteHeader({ active = "home" }: SiteHeaderProps) {
  return (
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
          <Link
            href="/#how"
            className="rg-nav-link"
            style={active === "home" ? undefined : undefined}
          >
            How it works
          </Link>
          <Link
            href="/report"
            className="rg-nav-link"
            style={active === "report" ? { color: "#F05A22" } : undefined}
          >
            Report need
          </Link>
          <Link
            href="/command-center"
            className="rg-nav-link"
            style={
              active === "command-center" ? { color: "#F05A22" } : undefined
            }
          >
            Command center
          </Link>
          <Link
            href="/architecture"
            className="rg-nav-link"
            style={active === "architecture" ? { color: "#F05A22" } : undefined}
          >
            Architecture
          </Link>
        </nav>
      </div>
    </header>
  );
}
