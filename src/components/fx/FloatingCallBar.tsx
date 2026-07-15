"use client";

import { useState } from "react";
import { AnimatePresence, motion, useScroll, useMotionValueEvent } from "framer-motion";
import { Phone, MessageCircle } from "lucide-react";
import { site } from "@/config/site";

/** Mobile-only sticky bottom bar: call + WhatsApp. Appears after scrolling. */
export default function FloatingCallBar() {
  const [visible, setVisible] = useState(false);
  const { scrollY } = useScroll();

  useMotionValueEvent(scrollY, "change", (v) => setVisible(v > 560));

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ y: 96, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 96, opacity: 0 }}
          transition={{ duration: 0.4, ease: [0.21, 0.6, 0.35, 1] }}
          className="fixed inset-x-3 bottom-3 z-40 md:hidden"
          style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
        >
          <div className="grid grid-cols-2 gap-2 rounded-2xl border border-white/10 bg-ink/85 p-2 shadow-2xl shadow-black/40 backdrop-blur-xl">
            <a
              href={`tel:${site.phoneHref}`}
              className="flex items-center justify-center gap-2 rounded-xl bg-volt py-3 text-sm font-semibold text-ink"
            >
              <Phone className="size-4" aria-hidden="true" />
              Sună acum
            </a>
            <a
              href={site.whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 rounded-xl border border-white/15 py-3 text-sm font-semibold text-paper"
            >
              <MessageCircle className="size-4" aria-hidden="true" />
              WhatsApp
            </a>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
