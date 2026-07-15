"use client";

import { useRef, type MouseEvent, type ReactNode } from "react";

/**
 * Tracks the cursor with CSS variables; the volt radial highlight itself is
 * rendered by the `.spotlight::after` rule in globals.css (hover-only).
 */
export default function SpotlightCard({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  function onMouseMove(e: MouseEvent<HTMLDivElement>) {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty("--spot-x", `${e.clientX - rect.left}px`);
    el.style.setProperty("--spot-y", `${e.clientY - rect.top}px`);
  }

  return (
    <div ref={ref} onMouseMove={onMouseMove} className={`spotlight ${className ?? ""}`}>
      {children}
    </div>
  );
}
