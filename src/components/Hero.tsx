"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import Magnetic from "@/components/fx/Magnetic";
import { site } from "@/config/site";

const HEADLINE_LINES = [["Telefonul", "potrivit,"], ["la", "prețul", "corect"]];

const MEDIA = {
  desktop: { video: "/videos/hero.mp4", poster: "/images/hero-poster.jpg" },
  mobile: { video: "/videos/hero-mobile.mp4", poster: "/images/hero-poster-mobile.jpg" },
} as const;

/**
 * Fullscreen cinematic hero — the urban-gsm signature look, adapted for
 * the shop: art-directed background video (16:9 desktop / 9:16 mobile),
 * film grain, word-by-word headline reveal, magnetic CTAs.
 */
export default function Hero() {
  const [videoReady, setVideoReady] = useState(false);
  const [viewport, setViewport] = useState<"desktop" | "mobile" | null>(null);
  const reduced = useReducedMotion();

  // Pick the video variant on the client; SSR renders only the poster.
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const update = () => {
      setVideoReady(false);
      setViewport(mq.matches ? "mobile" : "desktop");
    };
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const media = viewport ? MEDIA[viewport] : null;

  return (
    <section className="relative flex min-h-svh flex-col justify-end overflow-hidden bg-ink text-paper">
      {/* Background: poster underneath, video fades in once it can play. */}
      <div className="absolute inset-0" aria-hidden="true">
        <picture>
          <source media="(max-width: 767px)" srcSet={MEDIA.mobile.poster} />
          {/* Plain img: art-directed full-bleed background; next/image cannot switch sources per breakpoint. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={MEDIA.desktop.poster}
            alt=""
            fetchPriority="high"
            className="absolute inset-0 h-full w-full object-cover"
          />
        </picture>
        {!reduced && media && (
          <video
            key={viewport}
            className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-1000 ${
              videoReady ? "opacity-100" : "opacity-0"
            }`}
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            poster={media.poster}
            onCanPlay={() => setVideoReady(true)}
            tabIndex={-1}
          >
            <source src={media.video} type="video/mp4" />
          </video>
        )}
        {/* Dark top for text contrast, clear middle so the footage stays visible. */}
        <div className="absolute inset-0 bg-linear-to-b from-ink/85 via-ink/10 to-ink" />
        {/* Cinematic film grain over the footage. */}
        <div className="grain pointer-events-none absolute inset-0 opacity-[0.05] mix-blend-overlay" />
      </div>

      {/* Content anchored top-left, in the dark negative space of the footage. */}
      <div className="container-x relative flex flex-1 flex-col justify-start pb-24 pt-28 md:pt-36">
        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="mb-8 inline-flex w-fit items-center gap-3 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs font-medium uppercase tracking-[0.2em] text-white/70 backdrop-blur"
        >
          <span className="relative flex size-2" aria-hidden="true">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-volt opacity-60" />
            <span className="relative inline-flex size-2 rounded-full bg-volt" />
          </span>
          Magazin GSM · {site.address.city}
        </motion.p>

        <h1 className="font-display max-w-4xl text-[clamp(2.5rem,7.5vw,5.5rem)] font-medium leading-[1.02] tracking-tight">
          {HEADLINE_LINES.map((line, lineIndex) => (
            <span key={lineIndex} className="block">
              {line.map((word, wordIndex) => (
                <span key={wordIndex} className="inline-block overflow-hidden pb-1 align-bottom">
                  <motion.span
                    className="inline-block"
                    initial={{ y: "110%" }}
                    animate={{ y: 0 }}
                    transition={{
                      duration: 0.9,
                      delay: 0.2 + (lineIndex * line.length + wordIndex) * 0.07,
                      ease: [0.21, 0.6, 0.35, 1],
                    }}
                  >
                    {word}
                    {lineIndex === HEADLINE_LINES.length - 1 && wordIndex === line.length - 1 && (
                      <span className="text-volt">.</span>
                    )}
                    &nbsp;
                  </motion.span>
                </span>
              ))}
            </span>
          ))}
        </h1>

        <motion.ul
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.9 }}
          className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-white/70"
        >
          {["Garanție 24 luni la nou", "Refurbished verificat bucată cu bucată", "Ridicare gratuită din magazin"].map(
            (item, i) => (
              <li key={item} className="flex items-center gap-3">
                {i > 0 && <span className="size-1 rounded-full bg-volt" aria-hidden="true" />}
                {item}
              </li>
            ),
          )}
        </motion.ul>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 1.05 }}
          className="mt-8 flex flex-wrap items-center gap-4"
        >
          <Magnetic className="inline-block">
            <Link
              href="/c/telefoane"
              className="inline-flex items-center gap-2 rounded-full bg-volt px-8 py-4 text-sm font-semibold text-ink transition-all duration-300 hover:brightness-110 hover:shadow-[0_0_36px_rgba(204,255,0,0.35)]"
            >
              Vezi telefoanele
            </Link>
          </Magnetic>
          <Magnetic className="inline-block">
            <a
              href={site.whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full border border-white/20 px-8 py-4 text-sm font-semibold text-paper transition-colors duration-300 hover:border-volt/70 hover:text-volt"
            >
              Întreabă pe WhatsApp
            </a>
          </Magnetic>
        </motion.div>
      </div>

      {/* Scroll indicator */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.6, duration: 0.8 }}
        className="absolute bottom-8 right-6 hidden flex-col items-center gap-3 text-[10px] uppercase tracking-[0.3em] text-white/50 md:right-10 md:flex"
        aria-hidden="true"
      >
        Derulează
        <span className="relative h-10 w-px overflow-hidden bg-white/15">
          <motion.span
            className="absolute inset-x-0 top-0 h-4 bg-volt"
            animate={{ y: ["-100%", "300%"] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
          />
        </span>
      </motion.div>
    </section>
  );
}
