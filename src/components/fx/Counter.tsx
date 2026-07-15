"use client";

import { useEffect, useRef, useState } from "react";
import { animate, useInView, useReducedMotion } from "framer-motion";

/** Counts up from 0 when scrolled into view. Jumps straight to the value under reduced motion. */
export default function Counter({
  value,
  decimals = 0,
  suffix = "",
  duration = 1.8,
  className,
}: {
  value: number;
  decimals?: number;
  suffix?: string;
  duration?: number;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-60px" });
  const reduced = useReducedMotion();
  const [display, setDisplay] = useState(() => formatValue(0, decimals));

  useEffect(() => {
    if (!inView) return;
    if (reduced) {
      setDisplay(formatValue(value, decimals));
      return;
    }
    const controls = animate(0, value, {
      duration,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => setDisplay(formatValue(v, decimals)),
    });
    return () => controls.stop();
  }, [inView, reduced, value, decimals, duration]);

  return (
    <span ref={ref} className={className}>
      {display}
      {suffix}
    </span>
  );
}

function formatValue(v: number, decimals: number) {
  return v.toLocaleString("ro-RO", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}
