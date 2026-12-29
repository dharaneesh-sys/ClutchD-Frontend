"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ProductCard } from "@/components/marketplace/ProductCard";

/**
 * Horizontal product rail used for category-by-category browsing.
 * Cards keep a fixed width so the row reads like a shelf, not a grid.
 */
export function ProductRail({ title, subtitle, products, href, className }) {
  if (!Array.isArray(products) || products.length === 0) return null;

  return (
    <section className={className}>
      <div className="mb-3 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="type-title-3 text-[var(--foreground)]">{title}</h2>
          {subtitle && (
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">{subtitle}</p>
          )}
        </div>
        {href && (
          <Link
            href={href}
            className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[var(--primary-dark)] transition-colors hover:text-[var(--primary)]"
          >
            View all
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        )}
      </div>

      <div
        className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-3"
        style={{ scrollbarWidth: "thin" }}
      >
        {products.map((product) => (
          <div key={product.id} className="w-[168px] shrink-0 snap-start sm:w-[190px]">
            <ProductCard product={product} />
          </div>
        ))}
      </div>
    </section>
  );
}
