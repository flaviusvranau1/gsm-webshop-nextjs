import { conditionBadge } from "@/lib/domain/catalog-constants";

export function ConditionBadge({
  condition,
  grade,
}: {
  condition: string;
  grade?: string | null;
}) {
  const text = conditionBadge(condition, grade);
  if (!text) return null;
  return (
    <span className="rounded-sm bg-volt px-1.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-ink">
      {text}
    </span>
  );
}

export function DiscountBadge({
  priceBani,
  compareAtBani,
}: {
  priceBani: number;
  compareAtBani?: number | null;
}) {
  if (compareAtBani == null || compareAtBani <= priceBani) return null;
  const pct = Math.round(((compareAtBani - priceBani) / compareAtBani) * 100);
  return (
    <span className="rounded-sm bg-danger px-1.5 py-0.5 text-[11px] font-bold text-paper">
      -{pct}%
    </span>
  );
}

export function StockBadge({ available }: { available: number }) {
  if (available <= 0) {
    return (
      <span className="rounded-sm bg-ink-soft px-1.5 py-0.5 text-[11px] font-semibold text-paper/60">
        Stoc epuizat
      </span>
    );
  }
  if (available === 1) {
    return (
      <span className="rounded-sm bg-warning/20 px-1.5 py-0.5 text-[11px] font-semibold text-warning">
        Ultimul produs
      </span>
    );
  }
  if (available <= 3) {
    return (
      <span className="rounded-sm bg-warning/20 px-1.5 py-0.5 text-[11px] font-semibold text-warning">
        Stoc limitat
      </span>
    );
  }
  return (
    <span className="rounded-sm bg-success/15 px-1.5 py-0.5 text-[11px] font-semibold text-success">
      În stoc
    </span>
  );
}
