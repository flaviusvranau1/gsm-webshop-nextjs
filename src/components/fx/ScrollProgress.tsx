"use client";

import { motion, useScroll } from "framer-motion";

/** Thin volt progress bar pinned to the very top of the viewport. */
export default function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  return (
    <motion.div
      className="fixed inset-x-0 top-0 z-[60] h-0.5 origin-left bg-volt"
      style={{ scaleX: scrollYProgress }}
      aria-hidden="true"
    />
  );
}
