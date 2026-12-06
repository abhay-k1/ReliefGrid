import React from "react";

interface ScoutCellMarkProps {
  size?: number;
  variant?: "dark" | "light" | "signal";
  label?: string;
}

export function ScoutCellMark({
  size = 34,
  variant = "dark",
  label = "ReliefGrid mark",
}: ScoutCellMarkProps) {
  const cellFill = variant === "dark" ? "#F1EDE4" : "#16181A";
  const scoutFill =
    variant === "dark"
      ? "#F05A22"
      : variant === "light"
        ? "#C23B0B"
        : "#16181A";

  const isSmall = size <= 24;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 96 96"
      role="img"
      aria-label={label}
      style={{ flex: "none", display: "block" }}
    >
      <g fill={cellFill}>
        <rect x="0" y="0" width="24" height="24" />
        <rect x="36" y="0" width="24" height="24" />
        <rect x="72" y="0" width="24" height="24" />
        <rect x="0" y="36" width="24" height="24" />
        <rect x="36" y="36" width="24" height="24" />
        <rect x="0" y="72" width="24" height="24" />
        <rect x="36" y="72" width="24" height="24" />
        <rect x="72" y="72" width="24" height="24" />
      </g>
      {isSmall ? (
        <rect x="72" y="36" width="24" height="24" fill={scoutFill} />
      ) : (
        <>
          <rect
            x="74"
            y="38"
            width="20"
            height="20"
            fill="none"
            stroke={scoutFill}
            strokeWidth="4"
          />
          <rect x="80" y="44" width="8" height="8" fill={scoutFill} />
        </>
      )}
    </svg>
  );
}
