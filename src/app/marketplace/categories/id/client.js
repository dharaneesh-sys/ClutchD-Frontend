"use client";

import { useEffect, useMemo, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { PackageSearch, ArrowLeft, ArrowUpDown, ChevronDown } from "lucide-react";
import { useProductStore } from "@/store/productStore";
import { useCategoryStore } from "@/store/categoryStore";
import { PRODUCT_CATEGORIES, SORT_OPTIONS } from "@/lib/constants";
import { CategoryIcon } from "@/components/marketplace/CategoryIcon";
import { ProductCard } from "@/components/marketplace/ProductCard";
import { VehicleBar } from "@/components/marketplace/VehicleBar";
import { EmptyState } from "@/components/ui/EmptyState";
import { Shimmer } from "@/components/ui/Shimmer";
import { cn } from "@/lib/utils";
import {
  getCategoryMeta,
  getCategoryProducts,
  PARTS_CATEGORIES,
} from "@/lib/partsCatalog";

// ─── Helpers ──────────────────────────────────────────────────────────

function normalizeCat(s) {
  return s?.toLowerCase().replace(/[^a-z0-9]/g, "") || "";
}

function categoryMatches(productCategory, targetId) {
  const a = normalizeCat(productCategory);
  const b = normalizeCat(targetId);
  if (a === b) return true;
  const minLen = Math.min(a.length, b.length, 5);
  return a.substring(0, minLen) === b.substring(0, minLen);
}

function isSparePartsTarget(targetId) {
  const n = normalizeCat(targetId);
  return n.includes("spare") || n === "spares";
}

function isAccessoriesProduct(productCategory) {
  return normalizeCat(productCategory).includes("accessor");
}

function sortProducts(products, sortBy) {
  const sorted = [...products];
  if (sortBy === "price-asc") sorted.sort((a, b) => Number(a.price) - Number(b.price));
  else if (sortBy === "price-desc") sorted.sort((a, b) => Number(b.price) - Number(a.price));
  else if (sortBy === "rating") sorted.sort((a, b) => Number(b.rating) - Number(a.rating));
  return sorted;
}

// ─── Loading Skeleton ─────────────────────────────────────────────────

function CategoryProductsSkeleton() {
  return (
    <div className="space-y-5">
      <Shimmer variant="text" className="!h-3.5 !w-24" />
      <div className="flex items-center gap-3">
        <Shimmer variant="avatar" className="!h-12 !w-12 shrink-0" />
        <div className="flex-1 space-y-2">
          <Shimmer variant="title" className="!w-48" />
          <Shimmer variant="text" className="!h-3.5 !w-32" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="surface-card overflow-hidden rounded-2xl">
            <Shimmer variant="image" className="!h-32 !w-full !rounded-none" />
            <div className="space-y-2.5 p-3.5">
              <Shimmer variant="text" className="!h-2.5 !w-14" />
              <Shimmer variant="text" className="!h-4 !w-32" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────

export default function CategoryProductsClient({ id: idProp }) {
  const searchParams = useSearchParams();
  const id = idProp || searchParams.get("id");
  const { products, isLoading, fetchProducts } = useProductStore();
  const { categories, fetchCategories } = useCategoryStore();
  const [sortBy, setSortBy] = useState("featured");
  const [sortOpen, setSortOpen] = useState(false);

  useEffect(() => {
    fetchProducts();
    fetchCategories();
  }, [fetchProducts, fetchCategories]);

  const meta = useMemo(() => getCategoryMeta(id), [id]);

  const apiCategory = useMemo(
    () => categories.find((c) => c.slug === id || c.id === id),
    [categories, id],
  );
  const constCategory = useMemo(
    () => PRODUCT_CATEGORIES.find((c) => c.value === id),
    [id],
  );

  const filteredProducts = useMemo(() => {
    if (!id) return [];
    if (meta) return getCategoryProducts(products, id);
    if (isSparePartsTarget(id)) {
      return products.filter((p) => {
        const pc = p.category ?? p.categoryId;
        return !pc || !isAccessoriesProduct(pc);
      });
    }
    return products.filter((p) => categoryMatches(p.category ?? p.categoryId, id));
  }, [products, id, meta]);

  const sortedProducts = useMemo(
    () => sortProducts(filteredProducts, sortBy),
    [filteredProducts, sortBy],
  );

  const displayName = meta?.name || apiCategory?.name || constCategory?.label || id;
  const displayDescription =
    meta?.description ||
    apiCategory?.description ||
    constCategory?.description ||
    "Explore products in this category";
  const displayIcon = meta?.icon || id;

  return (
    <div className="space-y-5 p-4 pb-8 page-enter">
      <Link
        href="/marketplace/categories"
        className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--foreground)]"
      >
        <ArrowLeft size={14} />
        All categories
      </Link>

      {isLoading && products.length === 0 ? (
        <CategoryProductsSkeleton />
      ) : (
        <>
          <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface-card)] p-4 sm:p-5">
            <div className="flex items-start gap-3">
              <CategoryIcon category={displayIcon} size="md" />
              <div className="min-w-0 flex-1">
                <h1 className="type-headline-3 break-words text-[var(--foreground)]">
                  {displayName}
                </h1>
                <p className="type-body-2 mt-0.5 text-[var(--text-muted)]">
                  {displayDescription}
                </p>
                <p className="mt-2 text-xs font-semibold text-[var(--primary-dark)]">
                  {filteredProducts.length} part{filteredProducts.length !== 1 ? "s" : ""}
                </p>
              </div>
            </div>

            <div className="mt-4">
              <VehicleBar />
            </div>
          </div>

          {/* Sibling categories */}
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
            {PARTS_CATEGORIES.map((category) => (
              <Link
                key={category.slug}
                href={`/marketplace/categories/id?id=${category.slug}`}
                className={cn(
                  "shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors",
                  category.slug === id
                    ? "border-[var(--primary)] bg-[var(--surface-soft)] text-[var(--primary-dark)]"
                    : "border-[var(--border)] text-[var(--text-muted)] hover:bg-[var(--surface-soft)] hover:text-[var(--foreground)]",
                )}
              >
                {category.name}
              </Link>
            ))}
          </div>

          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-[var(--text-muted)]">
              Showing <span className="font-semibold text-[var(--foreground)]">{sortedProducts.length}</span>{" "}
              part{sortedProducts.length !== 1 ? "s" : ""}
            </p>

            <div className="relative">
              <button
                type="button"
                onClick={() => setSortOpen((v) => !v)}
                className="flex items-center gap-2 rounded-xl border border-[var(--border)] px-3 py-2 text-xs font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-soft)] hover:text-[var(--foreground)]"
              >
                <ArrowUpDown size={12} />
                {sortBy === "featured"
                  ? "Featured"
                  : SORT_OPTIONS.find((o) => o.value === sortBy)?.label || "Sort"}
                <ChevronDown size={12} className={cn("transition-transform", sortOpen && "rotate-180")} />
              </button>

              {sortOpen && (
                <div className="absolute right-0 top-full z-20 mt-1.5 min-w-[190px] overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-card)] shadow-[var(--shadow-card)] animate-scale-in">
                  {[{ value: "featured", label: "Featured" }, ...SORT_OPTIONS].map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => {
                        setSortBy(option.value);
                        setSortOpen(false);
                      }}
                      className={cn(
                        "w-full px-4 py-2.5 text-left text-xs font-medium transition-colors",
                        sortBy === option.value
                          ? "bg-[var(--surface-soft)] text-[var(--primary-dark)]"
                          : "text-[var(--text-muted)] hover:bg-[var(--surface-soft)] hover:text-[var(--foreground)]",
                      )}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {sortedProducts.length > 0 ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
              {sortedProducts.map((product, i) => (
                <div
                  key={product.id}
                  className="animate-fade-in-up"
                  style={{ animationDelay: `${(i % 8) * 40}ms` }}
                >
                  <ProductCard product={product} />
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={PackageSearch}
              title="No parts in this category yet"
              description={`We couldn't find any parts in "${displayName}". Check back soon or browse another category.`}
            />
          )}
        </>
      )}
    </div>
  );
}

export function CategoryProductsWithParams(props) {
  return (
    <Suspense fallback={<CategoryProductsSkeleton />}>
      <CategoryProductsClient {...props} />
    </Suspense>
  );
}
