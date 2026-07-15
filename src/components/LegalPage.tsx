import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";

/** Shared shell for the legal pages: consistent typography, print-friendly. */
export function LegalPage({
  title,
  updated,
  children,
}: {
  title: string;
  updated: string;
  children: React.ReactNode;
}) {
  return (
    <>
      <Navbar />
      <main className="container-x py-10">
        <h1 className="font-display text-3xl font-bold text-paper">{title}</h1>
        <p className="mt-1 text-xs text-paper/40">Ultima actualizare: {updated}</p>
        <div className="prose-legal mt-6 max-w-3xl space-y-4 text-sm leading-relaxed text-paper/70 [&_h2]:font-display [&_h2]:mt-6 [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-paper [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-1 [&_a]:text-volt">
          {children}
        </div>
      </main>
      <Footer />
    </>
  );
}
