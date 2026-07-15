declare global {
  interface Window {
    /** Lenis instance exposed for programmatic smooth scrolling. */
    __lenis?: import("lenis").default;
  }
}

export {};
