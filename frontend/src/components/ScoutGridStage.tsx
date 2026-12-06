"use client";

import React, {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

const COLS = 24;
const ROWS = 12;

interface WordEntry {
  hi: string;
  en: string;
  gloss: string;
  fs: string;
  line: string;
}

const WORDS: WordEntry[] = [
  {
    hi: "राहत",
    en: "rahat",
    gloss: "relief",
    fs: "36cqw",
    line: "What reaches people when help goes in order of need.",
  },
  {
    hi: "मदद",
    en: "madad",
    gloss: "help",
    fs: "36cqw",
    line: "A request, verified, then answered once.",
  },
  {
    hi: "सहारा",
    en: "sahara",
    gloss: "support",
    fs: "31cqw",
    line: "Something to hold on to while help is on the way.",
  },
  {
    hi: "आवाज़",
    en: "awaaz",
    gloss: "voice",
    fs: "31cqw",
    line: "Three voices from one street count as evidence.",
  },
  {
    hi: "ख़ामोशी",
    en: "khamoshi",
    gloss: "silence",
    fs: "26cqw",
    line: "No reports from a flooded ward is also a message. We scout it first.",
  },
];

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));

const subscribeReducedMotion = (cb: () => void) => {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};

const getReducedMotionSnapshot = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const getReducedMotionServerSnapshot = () => false;

export function ScoutGridStage() {
  const [wordIndex, setWordIndex] = useState(0);
  const [covered, setCovered] = useState(true);
  const [origin, setOrigin] = useState({
    x: COLS / 2 - 0.5,
    y: ROWS / 2 - 0.5,
  });
  const [hover, setHover] = useState({ x: -99, y: -99 });
  const [busy, setBusy] = useState(true);
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    getReducedMotionServerSnapshot
  );

  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    const timers = timersRef.current;
    const t1 = setTimeout(() => setCovered(false), 250);
    const t2 = setTimeout(() => setBusy(false), 1700);
    timers.push(t1, t2);

    return () => {
      timers.forEach((id) => clearTimeout(id));
    };
  }, []);

  const triggerNext = (ox: number, oy: number) => {
    if (busy) return;
    const step = reducedMotion ? 0 : 26;
    const far = Math.max(
      Math.hypot(ox, oy),
      Math.hypot(COLS - 1 - ox, oy),
      Math.hypot(ox, ROWS - 1 - oy),
      Math.hypot(COLS - 1 - ox, ROWS - 1 - oy)
    );
    const wait = far * step + 420;
    setBusy(true);
    setCovered(true);
    setOrigin({ x: ox, y: oy });

    const t1 = setTimeout(() => {
      setWordIndex((prev) => (prev + 1) % WORDS.length);
      setCovered(false);
    }, wait);

    const t2 = setTimeout(() => {
      setBusy(false);
    }, wait + far * step + 450);

    timersRef.current.push(t1, t2);
  };

  const cells = useMemo(() => {
    const step = reducedMotion ? 0 : 26;
    const list: { delay: string; dur: string; ring: string }[] = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const d = Math.hypot(c - origin.x, r - origin.y);
        const hd = Math.hypot(c - hover.x, r - hover.y);
        const a = Math.max(0, 1 - hd / 3.2);
        list.push({
          delay: `${Math.round(d * step)}ms`,
          dur: reducedMotion ? "0ms" : "380ms",
          ring: `rgba(240,90,34,${a > 0.02 ? a.toFixed(2) : "0"})`,
        });
      }
    }
    return list;
  }, [origin.x, origin.y, hover.x, hover.y, reducedMotion]);

  const word = WORDS[wordIndex];

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    setHover({
      x: ((e.clientX - box.left) / box.width) * COLS - 0.5,
      y: ((e.clientY - box.top) / box.height) * ROWS - 0.5,
    });
  };

  const handleMouseLeave = () => {
    setHover({ x: -99, y: -99 });
  };

  const handleStageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const cx = clamp(((e.clientX - box.left) / box.width) * COLS - 0.5, 0, COLS - 1);
    const cy = clamp(((e.clientY - box.top) / box.height) * ROWS - 0.5, 0, ROWS - 1);
    triggerNext(cx, cy);
  };

  return (
    <div
      style={{
        flex: "1 1 340px",
        width: "100%",
        minWidth: 0,
        maxWidth: "720px",
        display: "flex",
        flexDirection: "column",
        gap: "16px",
      }}
    >
      <div
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        onClick={handleStageClick}
        role="button"
        tabIndex={0}
        aria-label={`Interactive scout grid showing ${word.en} (${word.gloss}). Click to send a scout and reveal the next word.`}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            triggerNext(COLS / 2 - 0.5, ROWS / 2 - 0.5);
          }
        }}
        style={{
          position: "relative",
          aspectRatio: "2 / 1",
          containerType: "inline-size",
          background: "#16181A",
          border: "1px solid #5E584B",
          overflow: "hidden",
          cursor: "pointer",
        }}
      >
        <div
          lang="hi"
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontFamily: "var(--font-devanagari), sans-serif",
            fontWeight: 800,
            fontSize: word.fs,
            lineHeight: 1.2,
            color: "#F1EDE4",
            paddingBottom: "4cqw",
            userSelect: "none",
          }}
        >
          {word.hi}
        </div>
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: 0,
            display: "grid",
            gridTemplateColumns: `repeat(${COLS}, minmax(0, 1fr))`,
            gridAutoRows: "minmax(0, 1fr)",
          }}
        >
          {cells.map((c, idx) => (
            <div key={idx} style={{ position: "relative" }}>
              <div
                className="rg-hush-cell"
                style={{
                  position: "absolute",
                  inset: 0,
                  opacity: covered ? 1 : 0,
                  transition: `opacity ${c.dur} ease ${c.delay}`,
                }}
              />
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  boxShadow: `inset 0 0 0 2px ${c.ring}`,
                  transition: "box-shadow 140ms ease-out",
                }}
              />
            </div>
          ))}
        </div>
      </div>

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "16px",
        }}
      >
        <div aria-live="polite" style={{ flex: "1 1 280px", minWidth: 0 }}>
          <div
            className="rg-eyebrow"
            style={{ fontSize: "14px", letterSpacing: "0.08em", color: "#F05A22" }}
          >
            {word.en} / {word.gloss}
          </div>
          <div
            style={{
              fontSize: "17px",
              lineHeight: 1.45,
              color: "#B9B2A0",
              paddingTop: "4px",
            }}
          >
            {word.line}
          </div>
        </div>
        <button
          type="button"
          onClick={() => triggerNext(COLS / 2 - 0.5, ROWS / 2 - 0.5)}
          className="rg-btn-secondary"
          style={{
            padding: "0 20px",
            fontSize: "16px",
          }}
        >
          Send a scout
        </button>
      </div>
    </div>
  );
}
