"use client";

import { useEffect, useMemo } from "react";
import Link from "next/link";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { useProductStore } from "@/store/productStore";
import { CategoryCard } from "@/components/marketplace/CategoryCard";
import { VehicleBar } from "@/components/marketplace/VehicleBar";
import { getCategoryCounts } from "@/lib/partsCatalog";
import { Skeleton } from "@/components/ui/Skeleton";

export default function CategoriesPage() {
  const { products, isLoading, fetchProducts } = useProductStore();

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const categories = useMemo(() => getCategoryCounts(products), [products]);

  return (
    <div className="space-y-5 p-4 pb-8 page-enter">
      <div className="space-y-3">
        <Link
          href="/marketplace"
          className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--foreground)]"
        >
          <ArrowLeft size={14} />
          Parts Store
        </Link>

        <div className="flex items-start justify-between gap-3">
          <div className="space-y-0.5">
            <h1 className="type-headline-3 text-[var(--foreground)]">All categories</h1>
            <p className="type-body-2 text-[var(--text-muted)]">
              Every part in the store, grouped like a real parts counter
            </p>
          </div>
          <Link
            href="/marketplace/search"
            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--border)] px-3 py-1.5 text-xs font-semibold text-[var(--primary-dark)] transition-colors hover:bg-[var(--surface-soft)]"
          >
            Search
            <ChevronRight size={14} />
          </Link>
        </div>

        <VehicleBar />
      </div>

      {isLoading && products.length === 0 ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-36 rounded-2xl" />
          ))}
        </div>
      ) : categories.length > 0 ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {categories.map((category) => (
            <CategoryCard
              key={category.slug}
              category={{
                id: category.slug,
                name: category.name,
                productCount: category.productCount,
                description: category.description,
              }}
              icon={category.icon}
            />
          ))}
        </div>
      ) : (
        <div className="surface-card rounded-2xl px-4 py-8 text-center">
          <p className="text-sm font-semibold text-[var(--foreground)]">No categories yet</p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Parts will appear here as sellers list them.
          </p>
        </div>
      )}
    </div>
  );
}
