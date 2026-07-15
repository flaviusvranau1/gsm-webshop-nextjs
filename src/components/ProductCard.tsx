import Link from "next/link";
import type { ProductCardData } from "@/lib/services/catalog";
import { PriceTag } from "@/components/ui/PriceTag";
import { ConditionBadge, DiscountBadge, StockBadge } from "@/components/ui/Badges";

export function ProductCard({ product }: { product: ProductCardData }) {
  return (
    <Link
      href={`/p/${product.slug}`}
      className="group flex flex-col overflow-hidden rounded-xl border border-paper/10 bg-ink-soft transition-colors hover:border-volt/50"
    >
      <div className="relative aspect-square overflow-hidden bg-ink">
        {/* SVG demo placeholders — plain img on purpose (no optimizer for SVG). */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={product.imageUrl ?? "/images/products/placeholder.svg"}
          alt={product.imageAlt}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          loading="lazy"
        />
        <div className="absolute left-2 top-2 flex gap-1">
          <ConditionBadge condition={product.condition} grade={product.grade} />
          <DiscountBadge priceBani={product.priceBani} compareAtBani={product.compareAtBani} />
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <p className="text-xs uppercase tracking-wide text-paper/40">{product.brand}</p>
        <h3 className="font-display text-sm font-semibold leading-snug text-paper group-hover:text-volt">
          {product.title}
        </h3>
        <div className="mt-auto space-y-2">
          <PriceTag priceBani={product.priceBani} compareAtBani={product.compareAtBani} />
          <div className="flex items-center justify-between">
            <StockBadge available={product.availableStock} />
            <span className="text-[11px] text-paper/40">
              Garanție {product.warrantyMonths} luni
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}
