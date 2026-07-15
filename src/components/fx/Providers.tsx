"use client";

import { type ReactNode, useEffect } from "react";
import Lenis from "lenis";
import { MotionConfig } from "framer-motion";

/**
 * Global client providers (ported from urban-gsm-brasov): Lenis smooth
 * scrolling + Framer Motion config. `reducedMotion="user"` disables
 * transform animations for prefers-reduced-motion; Lenis is skipped too.
 */
export default function Providers({ children }: { children: ReactNode }) {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const lenis = new Lenis({ lerp: 0.12 });
    window.__lenis = lenis;

    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
      window.__lenis = undefined;
    };
  }, []);

  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
