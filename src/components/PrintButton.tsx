"use client";

export function PrintButton() {
  return (
    <button
      onClick={() => window.print()}
      className="mt-6 rounded bg-black px-4 py-2 text-sm font-bold text-white print:hidden"
    >
      Printează / salvează PDF
    </button>
  );
}
