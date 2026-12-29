"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Search,
  X,
  AlertTriangle,
  RefreshCw,
  ChevronRight,
  Plus,
  Heart,
  Sparkles,
  ArrowRight,
  Flame,
  Package,
  ShoppingCart,
  LifeBuoy,
} from "lucide-react";
import { useProductStore } from "@/store/productStore";
import { useCategoryStore } from "@/store/categoryStore";
import { CategoryCard } from "@/components/marketplace/CategoryCard";
import { ProductCard } from "@/components/marketplace/ProductCard";
import { ProductRail } from "@/components/marketplace/ProductRail";
import { VehicleBar } from "@/components/marketplace/VehicleBar";
import { TrustStrip } from "@/components/marketplace/TrustStrip";
import { Shimmer } from "@/components/ui/Shimmer";
import { useAuthStore } from "@/store/authStore";
import { Modal } from "@/components/ui/Modal";
import { SellerProductForm } from "@/components/marketplace/SellerProductForm";
import {
  getBrands,
  getCategoryCounts,
  getCategoryProducts,
  sortAvailable,
  sortNewest,
} from "@/lib/partsCatalog";

// ─── Loading Skeletons ──────────────────────────────────────────────────

function CategoryGridSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-6">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="surface-card flex flex-col items-center gap-2.5 rounded-2xl p-3.5">
          <Shimmer variant="avatar" className="!h-12 !w-12" />
          <Shimmer variant="text" className="!h-3.5 !w-16" />
          <Shimmer variant="text" className="!h-2.5 !w-10" />
        </div>
      ))}
    </div>
  );
}

function ProductRowSkeleton() {
  return (
    <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-2">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="w-[168px] shrink-0 sm:w-[190px]">
          <div className="surface-card overflow-hidden rounded-2xl">
            <Shimmer variant="image" className="!h-32 !w-full !rounded-none" />
            <div className="space-y-2.5 p-3.5">
              <Shimmer variant="text" className="!h-2.5 !w-14" />
              <Shimmer variant="text" className="!h-4 !w-32" />
              <Shimmer variant="text" className="!h-3 !w-24" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── Page ───────────────────────────────────────────────────────────────

export default function MarketplaceHome() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [sellOpen, setSellOpen] = useState(false);
  const role = useAuthStore((s) => s.user?.role);
  const canSell = role === "seller" || role === "admin";

  const {
    products,
    isLoading: productsLoading,
    error: productsError,
    fetchProducts,
  } = useProductStore();

  const { fetchCategories } = useCategoryStore();

  const status = (() => {
    if (productsLoading) return "LOADING";
    if (productsError) return "ERROR";
    if (products.length > 0) return "SUCCESS_WITH_DATA";
    return "SUCCESS_EMPTY";
  })();

  const handleRetry = useCallback(() => {
    fetchProducts();
    fetchCategories();
  }, [fetchProducts, fetchCategories]);

  useEffect(() => {
    fetchProducts();
    fetchCategories();
  }, [fetchProducts, fetchCategories]);

  const handleSearch = useCallback(
    (e) => {
      e.preventDefault();
      const q = searchQuery.trim();
      if (q) router.push(`/marketplace/search?q=${encodeURIComponent(q)}`);
    },
    [searchQuery, router],
  );

  // Live category counts from the real catalog (single source of truth).
  const categoryCounts = useMemo(() => getCategoryCounts(products), [products]);
  const brands = useMemo(() => getBrands(products, 10), [products]);
  const trending = useMemo(() => sortAvailable(products).slice(0, 8), [products]);
  const newArrivals = useMemo(() => sortNewest(products).slice(0, 8), [products]);

  // Kept for the store contract: accessory vs spare split of the catalog.
  const tileCounts = useMemo(() => {
    const norm = (s) => s?.toLowerCase().replace(/[^a-z0-9]/g, "") || "";
    let acc = 0;
    for (const p of products) {
      if (norm(p.category ?? p.categoryId).includes("accessor")) acc += 1;
    }
    return { acc, spare: products.length - acc };
  }, [products]);

  const categoryRails = useMemo(
    () =>
      categoryCounts
        .map((category) => ({
          category,
          items: getCategoryProducts(products, category.slug).slice(0, 8),
        }))
        .filter(({ items }) => items.length > 0),
    [categoryCounts, products],
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 pb-10 page-enter">
      {/* ── Error State ── */}
      {status === "ERROR" && (
        <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
          <AlertTriangle size={32} className="mb-3 text-[var(--primary-light)]" />
          <p className="mb-1 text-base font-semibold text-[var(--foreground)]">
            Unable to load the parts store
          </p>
          <p className="mb-5 text-sm text-[var(--text-muted)]">
            We couldn&apos;t reach the marketplace.
          </p>
          <button
            onClick={handleRetry}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--primary)] px-5 py-2.5 text-sm font-medium text-[var(--on-primary)] transition-colors hover:bg-[var(--primary-dark)]"
          >
            <RefreshCw size={16} />
            Retry
          </button>
        </div>
      )}

      {/* ── Hero ── */}
      <section className="relative overflow-hidden rounded-3xl bg-[linear-gradient(135deg,var(--primary-dark),var(--primary))] p-5 sm:p-7">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full border border-[color-mix(in_srgb,var(--on-primary)_18%,transparent)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-10 h-48 w-48 rounded-full bg-[color-mix(in_srgb,var(--on-primary)_8%,transparent)]"
        />

        <div className="relative space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[color-mix(in_srgb,var(--on-primary)_75%,transparent)]">
                ClutchD Parts Store
              </p>
              <h1 className="mt-1 text-2xl font-bold leading-tight text-[var(--on-primary)] sm:text-3xl">
                The right part.
                <br />
                The first time.
              </h1>
              <p className="mt-2 max-w-sm text-sm text-[color-mix(in_srgb,var(--on-primary)_82%,transparent)]">
                Genuine spares and accessories for your car, with fitment help before you buy.
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Link
                href="/marketplace/profile/favorites"
                aria-label="My favorites"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--on-primary)_14%,transparent)] text-[var(--on-primary)] transition-colors hover:bg-[color-mix(in_srgb,var(--on-primary)_22%,transparent)]"
              >
                <Heart size={17} />
              </Link>
              {canSell && (
                <button
                  type="button"
                  onClick={() => setSellOpen(true)}
                  aria-label="Sell a part"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--on-primary)_14%,transparent)] text-[var(--on-primary)] transition-colors hover:bg-[color-mix(in_srgb,var(--on-primary)_22%,transparent)]"
                >
                  <Plus size={18} />
                </button>
              )}
            </div>
          </div>

          <VehicleBar tone="hero" />

          <form onSubmit={handleSearch} role="search">
            <div className="relative">
              <Search
                size={17}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search parts, brands or part numbers…"
                className="h-12 w-full rounded-2xl border border-[color-mix(in_srgb,var(--on-primary)_20%,transparent)] bg-[var(--surface-card)] pl-10 pr-10 text-sm text-[var(--foreground)] placeholder:text-[var(--text-muted)] focus:border-[var(--primary)] focus:outline-none focus:ring-2 focus:ring-[var(--ring)]"
                aria-label="Search parts store"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-soft)] hover:text-[var(--foreground)]"
                >
                  <X size={15} />
                </button>
              )}
            </div>
          </form>

          <div>
            <p className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[color-mix(in_srgb,var(--on-primary)_70%,transparent)]">
              <Flame size={12} aria-hidden="true" />
              Popular searches
            </p>
            <div className="flex flex-wrap gap-2">
              {["Engine oil", "Brake shoes", "Battery", "Chain kit", "Spark plug"].map((term) => (
                <Link
                  key={term}
                  href={`/marketplace/search?q=${encodeURIComponent(term)}`}
                  className="rounded-full border border-[color-mix(in_srgb,var(--on-primary)_22%,transparent)] px-3 py-1.5 text-[11px] font-semibold text-[var(--on-primary)] transition-colors hover:bg-[color-mix(in_srgb,var(--on-primary)_12%,transparent)]"
                >
                  {term}
                </Link>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {categoryCounts.slice(0, 4).map((category) => (
              <Link
                key={category.slug}
                href={`/marketplace/categories/id?id=${category.slug}`}
                className="rounded-full border border-[color-mix(in_srgb,var(--on-primary)_22%,transparent)] px-3 py-1.5 text-[11px] font-semibold text-[var(--on-primary)] transition-colors hover:bg-[color-mix(in_srgb,var(--on-primary)_12%,transparent)]"
              >
                {category.name}
              </Link>
            ))}
            <span className="ml-auto text-[11px] text-[color-mix(in_srgb,var(--on-primary)_70%,transparent)]">
              {products.length} parts · {tileCounts.acc} accessories
            </span>
          </div>
        </div>
      </section>

      <TrustStrip />

      {/* ── Quick links ── */}
      <section aria-label="Quick store links" className="grid grid-cols-4 gap-2">
        {[
          { href: "/marketplace/profile/orders", label: "Orders", icon: Package },
          { href: "/marketplace/profile/favorites", label: "Favorites", icon: Heart },
          { href: "/marketplace/cart", label: "Cart", icon: ShoppingCart },
          { href: "/marketplace/profile/help", label: "Help", icon: LifeBuoy },
        ].map(({ href, label, icon: Icon }) => (
          <Link
            key={label}
            href={href}
            className="surface-card-interactive flex flex-col items-center gap-1.5 rounded-2xl px-2 py-3 text-center"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--surface-soft)] text-[var(--primary-dark)]">
              <Icon size={16} aria-hidden="true" />
            </span>
            <span className="text-[11px] font-semibold text-[var(--foreground)]">{label}</span>
          </Link>
        ))}
      </section>

      {/* ── Categories ── */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="type-title-3 text-[var(--foreground)]">Shop by category</h2>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              Browse the catalog the way a workshop does
            </p>
          </div>
          <Link
            href="/marketplace/categories"
            className="inline-flex items-center gap-0.5 text-xs font-semibold text-[var(--primary-dark)] transition-colors hover:text-[var(--primary)]"
          >
            See all
            <ChevronRight size={14} />
          </Link>
        </div>

        {productsLoading ? (
          <CategoryGridSkeleton />
        ) : categoryCounts.length > 0 ? (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-6">
            {categoryCounts.map((category) => (
              <CategoryCard
                key={category.slug}
                category={{
                  id: category.slug,
                  name: category.name,
                  productCount: category.productCount,
                }}
                icon={category.icon}
              />
            ))}
          </div>
        ) : (
          status !== "ERROR" && (
            <div className="surface-card rounded-2xl px-4 py-6 text-center">
              <p className="text-sm text-[var(--text-muted)]">No categories available.</p>
            </div>
          )
        )}
      </section>

      {/* ── Brands ── */}
      {brands.length > 0 && (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="type-title-3 text-[var(--foreground)]">Popular brands</h2>
            <span className="text-xs text-[var(--text-muted)]">Genuine & aftermarket</span>
          </div>
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
            {brands.map((brand) => (
              <Link
                key={brand.name}
                href={`/marketplace/search?q=${encodeURIComponent(brand.name)}`}
                className="surface-card-interactive flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2.5"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--surface-soft)] text-[11px] font-bold uppercase text-[var(--primary-dark)]">
                  {brand.name.slice(0, 1)}
                </span>
                <span className="text-xs font-semibold text-[var(--foreground)]">{brand.name}</span>
                <span className="text-[10px] text-[var(--text-muted)]">{brand.count}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* ── Trending ── */}
      {productsLoading ? (
        <ProductRowSkeleton />
      ) : (
        <ProductRail
          title="Popular right now"
          subtitle="In-stock parts riders and drivers ask for"
          products={trending}
          href="/marketplace/search"
        />
      )}

      {/* ── Category-by-category rows ── */}
      {categoryRails.map(({ category, items }) => (
        <ProductRail
          key={category.slug}
          title={category.name}
          subtitle={category.description}
          products={items}
          href={`/marketplace/categories/id?id=${category.slug}`}
        />
      ))}

      {/* ── New arrivals ── */}
      {newArrivals.length > 0 && (
        <section>
          <div className="mb-3 flex items-end justify-between gap-3">
            <div>
              <h2 className="type-title-3 text-[var(--foreground)]">New in the store</h2>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                Freshly listed parts from verified sellers
              </p>
            </div>
            <Link
              href="/marketplace/search"
              className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[var(--primary-dark)] hover:text-[var(--primary)]"
            >
              View all
              <ChevronRight size={14} />
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {newArrivals.slice(0, 4).map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      )}

      {/* ── Why ClutchD ── */}
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface-card)] p-5">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-soft)] text-[var(--primary-dark)]">
            <Sparkles size={18} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-[var(--foreground)]">
              Built for the way India buys parts
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-[var(--text-muted)]">
              Check fitment before you pay, compare real seller prices, and get the part delivered
              or ready for pickup. No guesswork, no wrong-fit returns.
            </p>
            <Link
              href="/marketplace/search"
              className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-[var(--primary-dark)] hover:text-[var(--primary)]"
            >
              Start with your vehicle
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* ── Sell Part modal (sellers only) ─────────────────────────── */}
      {canSell && (
        <Modal isOpen={sellOpen} onClose={() => setSellOpen(false)} title="Sell a part">
          <SellerProductForm onSuccess={() => setSellOpen(false)} />
        </Modal>
      )}
    </div>
  );
}
