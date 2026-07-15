"use client";

import type { ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";

/**
 * Animated circular gauge: the ring sweeps to its value when scrolled into
 * view (once). Center content is free-form (usually a Counter). Jumps
 * straight to the final state under prefers-reduced-motion.
 */
export default function DonutGauge({
  pct,
  size = 128,
  stroke = 11,
  color = "#ccff00",
  center,
  label,
}: {
  /** 0–100 fill of the ring */
  pct: number;
  size?: number;
  stroke?: number;
  color?: string;
  center: ReactNode;
  label: string;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, pct));
  const reduced = useReducedMotion();

  return (
    <div className="flex flex-col items-center">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="rgba(250,250,248,0.08)"
            strokeWidth={stroke}
          />
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={color}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={c}
            initial={{ strokeDashoffset: c }}
            whileInView={{ strokeDashoffset: c * (1 - clamped / 100) }}
            viewport={{ once: true, margin: "-40px" }}
            transition={{ duration: reduced ? 0 : 1.4, ease: [0.16, 1, 0.3, 1] }}
            style={{ filter: `drop-shadow(0 0 6px ${color}44)` }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          {center}
        </div>
      </div>
      <p className="mt-2 max-w-[10rem] text-center text-xs text-paper/50">{label}</p>
    </div>
  );
}
