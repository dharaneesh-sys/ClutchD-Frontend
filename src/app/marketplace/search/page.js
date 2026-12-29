"use client";

import { useState, useEffect, useMemo, useCallback, useRef, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Search,
  SlidersHorizontal,
  X,
  ArrowUpDown,
  ChevronDown,
  PackageSearch,
  AlertTriangle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useProductStore } from "@/store/productStore";
import { SORT_OPTIONS } from "@/lib/constants";
import { ProductCard } from "@/components/marketplace/ProductCard";
import { SearchFilters } from "@/components/marketplace/SearchFilters";
import { VehicleBar } from "@/components/marketplace/VehicleBar";
import { PARTS_CATEGORIES } from "@/lib/partsCatalog";
import { Shimmer, ShimmerCard } from "@/components/ui/Shimmer";
import { EmptyState } from "@/components/ui/EmptyState";

/* ────────────────────────────────────────────────────────────────────
 *  Helpers
 * ──────────────────────────────────────────────────────────────────── */

function parsePriceRange(value) {
  if (!value) return null;
  const match = value.match(/^(\d+)(?:\-(\d+))?\+?$/);
  if (!match) return null;
  return {
    min: Number(match[1]),
    max: match[2] ? Number(match[2]) : Infinity,
  };
}

function matchesFilters(product, filters) {
  // Categories
  if (filters.categories?.length) {
    if (!filters.categories.includes(product.category)) return false;
  }

  // Price range
  if (filters.priceRange) {
    const range = parsePriceRange(filters.priceRange);
    if (range) {
      if (product.price < range.min || product.price > range.max) return false;
    }
  }

  // Brand
  if (filters.brand) {
    if (product.brand?.toLowerCase() !== filters.brand.toLowerCase()) return false;
  }

  // Availability
  if (filters.availability) {
    if (!product.availability) return false;
  }

  return true;
}

function sortProducts(products, sortBy) {
  const sorted = [...products];
  switch (sortBy) {
    case "price-asc":
      sorted.sort((a, b) => a.price - b.price);
      break;
    case "price-desc":
      sorted.sort((a, b) => b.price - a.price);
      break;
    case "rating":
      sorted.sort((a, b) => b.rating - a.rating);
      break;
    case "popularity":
      sorted.sort((a, b) => (b.rating * b.price) - (a.rating * a.price));
      break;
    default:
      break;
  }
  return sorted;
}

/* ────────────────────────────────────────────────────────────────────
 *  Loading Skeleton
 * ──────────────────────────────────────────────────────────────────── */

function SearchSkeleton() {
  return (
    <div className="p-4 space-y-6">
      {/* Search bar skeleton */}
      <Shimmer className="!h-12 !w-full !rounded-2xl" />

      {/* Sort bar skeleton */}
      <div className="flex items-center justify-between">
        <Shimmer variant="text" className="!h-4 !w-40" />
        <Shimmer variant="button" className="!h-9 !w-44 !rounded-xl" />
      </div>

      {/* Results grid skeleton */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <ShimmerCard key={i} lines={2} hasAvatar={false} hasActions={false} />
        ))}
      </div>
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────────
 *  Search Page Content (needs Suspense for useSearchParams)
 * ──────────────────────────────────────────────────────────────────── */

function SearchPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("q") || "";

  const [localQuery, setLocalQuery] = useState(initialQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery);
  const [sortBy, setSortBy] = useState("popularity");
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [showSortDropdown, setShowSortDropdown] = useState(false);
  const debounceRef = useRef(null);
  const sortDropdownRef = useRef(null);

  const {
    products,
    filters,
    isLoading,
    error: productsError,
    searchProducts,
    setFilter,
    clearFilters,
    fetchProducts,
  } = useProductStore();

  // Derive display state from search data
  const searchState = useMemo(() => {
    if (productsError) return "ERROR";
    if (isLoading) return "LOADING";
    if (products.length > 0) return "RESULTS";
    if (!debouncedQuery && !Object.values(filters).some((v) => v != null)) return "NO_QUERY";
    return "NO_RESULTS";
  }, [productsError, isLoading, products.length, debouncedQuery, filters]);

  // Fetch products on mount
  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  // Sync initial query from URL → store
  useEffect(() => {
    if (initialQuery) {
      searchProducts(initialQuery);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Debounce search query updates → URL + store
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setDebouncedQuery(localQuery);
    }, 300);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [localQuery]);

  // Sync debounced query → store + URL
  useEffect(() => {
    searchProducts(debouncedQuery);
    const urlParams = new URLSearchParams(searchParams.toString());
    if (debouncedQuery) {
      urlParams.set("q", debouncedQuery);
    } else {
      urlParams.delete("q");
    }
    router.replace(`/marketplace/search${urlParams.toString() ? `?${urlParams.toString()}` : ""}`, {
      scroll: false,
    });
  }, [debouncedQuery]); // eslint-disable-line react-hooks/exhaustive-deps

  // Fetch from backend with filter/sort params when they change
  // Falls back to client-side filtering (below) when backend is unreachable
  useEffect(() => {
    const params = {};
    if (debouncedQuery) params.search = debouncedQuery;
    if (filters.categories?.length) params.category = filters.categories[0];
    if (filters.priceRange) {
      const range = parsePriceRange(filters.priceRange);
      if (range) {
        params.min_price = range.min;
        if (range.max !== Infinity) params.max_price = range.max;
      }
    }
    if (filters.brand) params.brand = filters.brand;
    if (filters.availability) params.in_stock = true;
    if (sortBy !== "popularity") params.sort_by = sortBy;
    params.limit = 50;
    fetchProducts(params);
  }, [debouncedQuery, filters, sortBy]); // eslint-disable-line react-hooks/exhaustive-deps

  // Client-side safety net — refines backend results via matchesFilters + sortProducts
  const results = useMemo(() => {
    const filtered = products.filter((p) => matchesFilters(p, filters));
    return sortProducts(filtered, sortBy);
  }, [products, filters, sortBy]);

  const handleFilterChange = useCallback(
    (name, value) => setFilter(name, value),
    [setFilter]
  );

  const handleClearFilters = useCallback(() => {
    clearFilters();
    setLocalQuery("");
  }, [clearFilters]);

  const handleClearSearch = useCallback(() => {
    setLocalQuery("");
  }, []);

  const currentSortLabel =
    SORT_OPTIONS.find((o) => o.value === sortBy)?.label || "Sort";

  const handleRetry = useCallback(() => {
    const params = {};
    if (debouncedQuery) params.search = debouncedQuery;
    if (filters.categories?.length) params.category = filters.categories[0];
    if (filters.priceRange) {
      const range = parsePriceRange(filters.priceRange);
      if (range) {
        params.min_price = range.min;
        if (range.max !== Infinity) params.max_price = range.max;
      }
    }
    if (filters.brand) params.brand = filters.brand;
    if (filters.availability) params.in_stock = true;
    if (sortBy !== "popularity") params.sort_by = sortBy;
    params.limit = 50;
    fetchProducts(params);
  }, [debouncedQuery, filters, sortBy, fetchProducts]);

  // Close sort dropdown on outside click
  useEffect(() => {
    function handleClick(e) {
      if (sortDropdownRef.current && !sortDropdownRef.current.contains(e.target)) {
        setShowSortDropdown(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  return (
    <div className="min-h-dvh">
      {/* ─── Search Header ─────────────────────────────────── */}
      <div className="sticky top-0 z-30 surface-card rounded-none border-b border-border-subtle">
        <div className="max-w-7xl mx-auto space-y-3 px-4 py-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h1 className="type-headline-3 text-foreground">Find the right part</h1>
              <p className="text-xs text-text-muted">Search the full ClutchD parts catalog</p>
            </div>
          </div>

          <VehicleBar />

          <div className="relative">
            <Search
              size={18}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-text-dim pointer-events-none"
            />
            <input
              type="text"
              value={localQuery}
              onChange={(e) => setLocalQuery(e.target.value)}
              placeholder="Search products, brands, categories…"
              className={cn(
                "w-full rounded-2xl border border-border-subtle",
                // pl-11 clears the left icon; pr-11 reserves room for the X
                // button so icon and clear control never overlap.
                "bg-surface-container-low pl-11 pr-11 py-3 text-sm text-foreground",
                "placeholder:text-text-dim",
                "focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20",
                "transition-all"
              )}
              aria-label="Search products"
            />
            {localQuery && (
              <button
                type="button"
                onClick={handleClearSearch}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-lg hover:bg-surface-soft transition-colors text-text-dim"
                aria-label="Clear search"
              >
                <X size={16} />
              </button>
            )}
          </div>

          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-0.5">
            {PARTS_CATEGORIES.map((category) => (
              <button
                key={category.slug}
                type="button"
                onClick={() => router.push(`/marketplace/categories/id?id=${category.slug}`)}
                className="shrink-0 rounded-full border border-border-subtle px-3 py-1.5 text-[11px] font-semibold text-text-muted transition-colors hover:bg-surface-soft hover:text-foreground"
              >
                {category.name}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ─── Main Content ──────────────────────────────────── */}
      {searchState === "LOADING" && <SearchSkeleton />}

      {searchState === "ERROR" && (
        <div className="max-w-7xl mx-auto px-4 py-16">
          <div className="flex flex-col items-center justify-center text-center">
            <div className="w-14 h-14 rounded-2xl bg-[color-mix(in_srgb,var(--danger)_14%,transparent)] flex items-center justify-center mb-4">
              <AlertTriangle size={26} className="text-danger" />
            </div>
            <h2 className="text-lg font-semibold text-foreground mb-1">
              Couldn&rsquo;t load search results
            </h2>
            <p className="text-sm text-text-muted max-w-md mb-6">
              {productsError || "The server is currently unreachable. Please try again."}
            </p>
            <button
              type="button"
              onClick={handleRetry}
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--primary)] px-5 py-2.5 text-sm font-semibold text-[var(--on-primary)] hover:bg-[var(--primary-dark)] transition-colors"
            >
              Try Again
            </button>
          </div>
        </div>
      )}

      {searchState === "NO_QUERY" && (
        <div className="mx-auto max-w-3xl px-4 py-8">
          <div className="mb-6 text-center">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-soft text-[var(--primary-dark)]">
              <Search size={26} aria-hidden="true" />
            </div>
            <h2 className="text-lg font-semibold text-foreground">What part do you need?</h2>
            <p className="mx-auto mt-1 max-w-md text-sm text-text-muted">
              Search the full catalog or start with a category below.
            </p>
          </div>

          <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-text-muted">
            Popular searches
          </p>
          <div className="mb-7 flex flex-wrap gap-2">
            {["Engine oil", "Brake", "Battery", "Chain", "Spark plug", "Air filter"].map((term) => (
              <button
                key={term}
                type="button"
                onClick={() => setLocalQuery(term)}
                className="rounded-full border border-border-subtle px-3.5 py-2 text-xs font-semibold text-text-muted transition-colors hover:border-primary/40 hover:bg-surface-soft hover:text-foreground"
              >
                {term}
              </button>
            ))}
          </div>

          <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-text-muted">
            Browse by category
          </p>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {PARTS_CATEGORIES.map((category) => (
              <Link
                key={category.slug}
                href={`/marketplace/categories/id?id=${category.slug}`}
                className="surface-card-interactive flex flex-col gap-1 rounded-2xl p-4"
              >
                <span className="text-sm font-semibold text-foreground">{category.name}</span>
                <span className="text-xs leading-snug text-text-muted">{category.description}</span>
              </Link>
            ))}
          </div>
        </div>
      )}

      {searchState === "NO_RESULTS" && (
        <div className="max-w-7xl mx-auto px-4 py-5">
          <div className="flex gap-6">
            <SearchFilters
              filters={filters}
              onFilterChange={handleFilterChange}
              onClear={handleClearFilters}
              isMobileOpen={mobileFilterOpen}
              onMobileClose={() => setMobileFilterOpen(false)}
            />
            <div className="flex-1 min-w-0">
              <EmptyState
                icon={PackageSearch}
                title="No products found"
                description={
                  debouncedQuery
                    ? `We couldn't find any products matching "${debouncedQuery}". Try adjusting your search or filters.`
                    : "No products match your current filters. Try broadening your criteria."
                }
                className="mt-8"
              />
            </div>
          </div>
        </div>
      )}

      {searchState === "RESULTS" && (
        <div className="max-w-7xl mx-auto px-4 py-5">
          <div className="flex gap-6">
            <SearchFilters
              filters={filters}
              onFilterChange={handleFilterChange}
              onClear={handleClearFilters}
              isMobileOpen={mobileFilterOpen}
              onMobileClose={() => setMobileFilterOpen(false)}
            />

            <div className="flex-1 min-w-0">
              {/* Sort & results count bar */}
              <div className="flex items-center justify-between mb-5 gap-4 flex-wrap">
                <p className="text-sm text-text-muted shrink-0">
                  <span className="text-foreground font-semibold">{results.length}</span>{" "}
                  result{results.length !== 1 ? "s" : ""}
                  {debouncedQuery && (
                    <span>
                      {" "}
                      for &ldquo;<span className="text-text-muted">{debouncedQuery}</span>&rdquo;
                    </span>
                  )}
                  {Object.values(filters).some((v) => v != null) && (
                    <span className="text-text-dim"> (filtered)</span>
                  )}
                </p>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setMobileFilterOpen(true)}
                    className={cn(
                      "lg:hidden flex items-center gap-2 rounded-xl border border-border-subtle",
                      "px-3.5 py-2 text-xs font-medium text-text-muted",
                      "hover:bg-surface-soft hover:text-foreground transition-colors"
                    )}
                  >
                    <SlidersHorizontal size={14} />
                    Filters
                    {Object.values(filters).some(
                      (v) => v !== null && v !== undefined && !(Array.isArray(v) && v.length === 0)
                    ) && (
                      <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                    )}
                  </button>

                  {/* Sort dropdown */}
                  <div className="relative" ref={sortDropdownRef}>
                    <button
                      type="button"
                      onClick={() => setShowSortDropdown((v) => !v)}
                      className={cn(
                        "flex items-center gap-2 rounded-xl border border-border-subtle",
                        "px-3.5 py-2 text-xs font-medium text-text-muted",
                        "hover:bg-surface-soft hover:text-foreground transition-colors",
                        "min-w-[140px] justify-between"
                      )}
                    >
                      <span className="flex items-center gap-1.5">
                        <ArrowUpDown size={12} />
                        {currentSortLabel}
                      </span>
                      <ChevronDown
                        size={12}
                        className={cn(
                          "transition-transform",
                          showSortDropdown && "rotate-180"
                        )}
                      />
                    </button>

                    {showSortDropdown && (
                      <div className="absolute right-0 top-full mt-1.5 z-20 min-w-[180px] surface-card rounded-xl overflow-hidden animate-scale-in">
                        {SORT_OPTIONS.map((option) => (
                          <button
                            key={option.value}
                            type="button"
                            onClick={() => {
                              setSortBy(option.value);
                              setShowSortDropdown(false);
                            }}
                            className={cn(
                              "w-full text-left px-4 py-2.5 text-xs font-medium transition-colors",
                              sortBy === option.value
                                ? "bg-primary/20 text-primary-light"
                                : "text-text-muted hover:bg-surface-soft hover:text-foreground"
                            )}
                          >
                            {option.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
                {results.map((product, i) => (
                  <div
                    key={product.id}
                    className="animate-fade-in-up"
                    style={{ animationDelay: `${(i % 8) * 50}ms` }}
                  >
                    <ProductCard product={product} />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────────
 *  Exported page (Suspense boundary for useSearchParams)
 * ──────────────────────────────────────────────────────────────────── */

export default function SearchPage() {
  return (
    <Suspense fallback={<SearchSkeleton />}>
      <SearchPageContent />
    </Suspense>
  );
}
