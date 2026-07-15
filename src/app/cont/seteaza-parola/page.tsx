import { Suspense } from "react";
import { SetPasswordForm } from "./SetPasswordForm";

export const dynamic = "force-dynamic";

export default async function SetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  return (
    <main className="flex min-h-screen items-center justify-center bg-ink p-4">
      <div className="w-full max-w-sm rounded-2xl border border-paper/15 bg-ink-soft p-8">
        <h1 className="font-display text-2xl font-bold text-paper">Alege-ți parola</h1>
        <p className="mt-2 text-sm text-paper/60">
          Contul se creează cu datele din comanda ta — tu doar setezi parola. Un singur pas și gata.
        </p>
        <Suspense>
          <SetPasswordForm token={token ?? ""} />
        </Suspense>
      </div>
    </main>
  );
}
