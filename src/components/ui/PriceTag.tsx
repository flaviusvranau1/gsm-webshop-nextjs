import { formatBani } from "@/lib/domain/money";

/**
 * Price display with optional struck-through reference price.
 * Omnibus (L148/2023): when a discount is shown, the small print states the
 * lowest price of the last 30 days.
 */
export function PriceTag({
  priceBani,
  compareAtBani,
  omnibusBani,
  size = "md",
}: {
  priceBani: number;
  compareAtBani?: number | null;
  omnibusBani?: number | null;
  size?: "md" | "lg";
}) {
  const hasDiscount = compareAtBani != null && compareAtBani > priceBani;
  return (
    <div>
      <div className="flex items-baseline gap-2">
        <span
          className={
            size === "lg"
              ? "font-display text-3xl font-bold text-paper"
              : "font-display text-lg font-semibold text-paper"
          }
        >
          {formatBani(priceBani)}
        </span>
        {hasDiscount && (
          <span className="text-sm text-paper/50 line-through">{formatBani(compareAtBani)}</span>
        )}
      </div>
      {hasDiscount && (
        <p className="mt-0.5 text-xs text-paper/40">
          Cel mai mic preț din ultimele 30 de zile:{" "}
          {formatBani(omnibusBani ?? Math.min(priceBani, compareAtBani))}
        </p>
      )}
    </div>
  );
}
