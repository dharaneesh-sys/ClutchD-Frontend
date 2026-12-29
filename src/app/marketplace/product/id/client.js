'use client';

import { useEffect, useState, useMemo, useCallback, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  Truck,
  Star,
  Package,
  ShoppingCart,
  Check,
  Car,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  ShieldCheck,
  RotateCcw,
  BadgeCheck,
} from 'lucide-react';
import { useProductStore } from '@/store/productStore';
import { useCartStore } from '@/store/cartStore';
import { useAuthStore } from '@/store/authStore';
import api from '@/lib/api';

import { ProductImage } from '@/components/marketplace/ProductImage';
import { ProductCard } from '@/components/marketplace/ProductCard';
import { VehicleSelector } from '@/components/marketplace/VehicleSelector';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { GlassCard } from '@/components/ui/GlassCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { cn, formatCurrency, formatDate } from '@/lib/utils';
import { Shimmer, ShimmerCard } from '@/components/ui/Shimmer';
import { checkFitment } from '@/lib/fitment';
import { readSelectedVehicle } from '@/lib/vehicleSelection';

/* ──────────────────────────────────────────────────────────────
 *  Loading skeleton
 * ────────────────────────────────────────────────────────────── */

function ProductDetailSkeleton() {
  return (
    <div className="mx-auto max-w-7xl space-y-8 p-4" aria-busy="true">
      <Shimmer className="h-5 w-36 rounded-lg" />
      <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
        <Shimmer variant="image" className="aspect-square rounded-2xl" />
        <div className="space-y-4">
          <Shimmer variant="title" className="w-3/4" />
          <Shimmer className="h-4 w-1/3 rounded-lg" />
          <Shimmer className="h-4 w-1/2 rounded-lg" />
          <Shimmer variant="text" />
          <Shimmer variant="text" className="w-2/3" />
          <div className="flex gap-2 pt-2">
            <Shimmer variant="badge" />
            <Shimmer variant="badge" />
          </div>
        </div>
      </div>
      <ShimmerCard lines={4} hasAvatar={false} hasActions={false} />
      <div className="space-y-4">
        <Shimmer className="h-6 w-44 rounded-lg" />
        <div className="flex gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="w-48 shrink-0">
              <ShimmerCard lines={2} hasAvatar={false} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────
 *  Main Page Component
 * ────────────────────────────────────────────────────────────── */

export default function ProductDetailClient({ id: idProp }) {
  const searchParams = useSearchParams();
  const id = idProp || searchParams.get('id');

  const {
    products,
    isLoading,
    fetchProducts,
    getProductById,
    fetchProductById,
  } = useProductStore();

  const addItem = useCartStore((s) => s.addItem);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  const [fitmentResult, setFitmentResult] = useState(null);
  const [fitmentLoading, setFitmentLoading] = useState(false);
  const [deepLinkAttempted, setDeepLinkAttempted] = useState(false);
  const [addingToCart, setAddingToCart] = useState(false);
  const [registeredVehicles, setRegisteredVehicles] = useState([]);
  const [selectedVehicle, setSelectedVehicle] = useState(null);
  const [initialLoadDone, setInitialLoadDone] = useState(false);

  useEffect(() => {
    if (products.length === 0 && !isLoading) {
      fetchProducts();
    }
  }, [products.length, isLoading, fetchProducts]);

  useEffect(() => {
    if (deepLinkAttempted) return;
    if (!id || getProductById(id) !== null) {
      setInitialLoadDone(true);
      return;
    }
    if (isLoading) return;
    setDeepLinkAttempted(true);
    Promise.resolve(fetchProductById(id)).finally(() => setInitialLoadDone(true));
  }, [id, isLoading, deepLinkAttempted, getProductById, fetchProductById]);

  useEffect(() => {
    if (!isAuthenticated) return;
    api.get('/vehicles').then((res) => {
      if (Array.isArray(res.data)) setRegisteredVehicles(res.data);
    }).catch(() => {});
  }, [isAuthenticated]);

  const initialVehicle = useMemo(() => {
    if (typeof window !== 'undefined') {
      const saved = readSelectedVehicle();
      if (saved) {
        return {
          make: saved.make,
          model: saved.model,
          year: String(saved.year || ''),
          variant: saved.variant || '',
        };
      }
    }
    if (registeredVehicles.length === 0) return null;
    const v = registeredVehicles[0];
    return {
      make: (v.make || '').toLowerCase().replace(/\s+/g, '-'),
      model: (v.model || '').toLowerCase().replace(/\s+/g, '-'),
      year: String(v.year || ''),
      variant: '',
    };
  }, [registeredVehicles]);

  const product = useMemo(() => getProductById(id), [id, getProductById]);

  useEffect(() => {
    if (product) setInitialLoadDone(true);
  }, [product]);

  const relatedProducts = useMemo(
    () =>
      product
        ? products.filter((p) => p.category === product.category && p.id !== product.id).slice(0, 8)
        : [],
    [product, products],
  );

  const handleCheckFitment = useCallback(async () => {
    if (!selectedVehicle) return;
    setFitmentLoading(true);
    setFitmentResult(null);
    try {
      const result = await checkFitment(product, selectedVehicle);
      setFitmentResult(result);
    } catch {
      setFitmentResult({
        compatible: false,
        nonFittingParts: ['Unable to check compatibility. Please try again.'],
        source: 'error',
      });
    } finally {
      setFitmentLoading(false);
    }
  }, [product, selectedVehicle]);

  const handleAddToCart = useCallback(() => {
    if (addingToCart || !product) return;
    setAddingToCart(true);
    addItem(
      { id: product.id, price: product.price ?? 0, name: product.name, image: product.image },
      { id: product.vendorId || null, name: product.vendor || null },
    );
    setTimeout(() => setAddingToCart(false), 1500);
  }, [addingToCart, product, addItem]);

  if (!product && !initialLoadDone) {
    return <ProductDetailSkeleton />;
  }

  if (!product) {
    return (
      <div className="p-4">
        <EmptyState
          icon={Package}
          title="Product Not Found"
          description="We couldn't find a product with this ID. It may have been removed or the link may be incorrect."
          action={
            <Link href="/marketplace">
              <Button variant="primary">Browse Marketplace</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const hasRating = Number(product.rating ?? 0) > 0;
  const price = Number(product.price ?? 0);

  return (
    <div className="mx-auto max-w-7xl space-y-8 p-4 pb-28 sm:pb-8 animate-fade-in-up">
      <Link
        href="/marketplace"
        className="inline-flex items-center gap-1.5 text-sm text-[var(--text-muted)] transition-colors hover:text-[var(--foreground)]"
      >
        <ArrowLeft size={16} />
        Back to Marketplace
      </Link>

      {/* ── Product Hero ──────────────────────────────────── */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 md:gap-8">
        <div className="relative overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface-card)]">
          <ProductImage
            src={product.image}
            alt={product.name}
            productName={product.name}
            className="aspect-square w-full"
          />
          <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
            {product.category && (
              <Badge variant="glass" className="w-fit">{product.category}</Badge>
            )}
            <span
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold',
                product.availability
                  ? 'bg-[color-mix(in_srgb,var(--success)_16%,transparent)] text-[var(--success)]'
                  : 'bg-[var(--surface-soft)] text-[var(--text-muted)]',
              )}
            >
              <span className={cn('h-1.5 w-1.5 rounded-full', product.availability ? 'bg-[var(--success)]' : 'bg-[var(--text-muted)]')} />
              {product.availability ? 'In stock' : 'Out of stock'}
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">
            {product.brand || product.vendor || 'ClutchD Parts'}
          </p>

          <h1 className="text-2xl font-bold leading-tight text-[var(--foreground)] sm:text-3xl">
            {product.name}
          </h1>

          <div className="flex flex-wrap items-center gap-3">
            <p className="text-3xl font-bold tracking-tight text-[var(--foreground)]">
              {formatCurrency(price)}
            </p>
            {hasRating && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--text-muted)]">
                <Star size={12} className="fill-[var(--color-icon-highlight)] text-icon-highlight" />
                {Number(product.rating).toFixed(1)}
              </span>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {product.deliveryTime && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] px-3 py-1.5 text-xs font-medium text-[var(--text-muted)]">
                <Truck size={13} />
                Delivery in {product.deliveryTime} day{String(product.deliveryTime) === '1' ? '' : 's'}
              </span>
            )}
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] px-3 py-1.5 text-xs font-medium text-[var(--text-muted)]">
              <ShieldCheck size={13} />
              Genuine part
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] px-3 py-1.5 text-xs font-medium text-[var(--text-muted)]">
              <RotateCcw size={13} />
              7-day returns
            </span>
          </div>

          {product.description && (
            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
              {product.description}
            </p>
          )}

          <div className="mt-1 hidden sm:block">
            <Button
              variant="primary"
              size="lg"
              onClick={handleAddToCart}
              disabled={addingToCart || !product.availability}
              className="w-full sm:w-fit"
            >
              {addingToCart ? (
                <>
                  <Check size={18} className="mr-2" />
                  Added to Cart
                </>
              ) : (
                <>
                  <ShoppingCart size={18} className="mr-2" />
                  Add to Cart
                </>
              )}
            </Button>
          </div>

          <div className="mt-1 flex items-center gap-2 text-xs text-[var(--text-muted)]">
            <BadgeCheck size={14} className="text-[var(--primary-dark)]" />
            Sold by <span className="font-semibold text-[var(--foreground)]">{product.vendor || 'ClutchD verified seller'}</span>
          </div>
        </div>
      </div>

      {/* ── Vehicle Fitment ───────────────────────────────── */}
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface-card)] p-4 sm:p-5">
        <div className="mb-4 flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-soft)] text-[var(--primary-dark)]">
            <Car size={18} />
          </span>
          <div>
            <h2 className="text-base font-semibold text-[var(--foreground)]">Vehicle compatibility</h2>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              Select your car and we&apos;ll verify this part fits before you buy.
            </p>
          </div>
        </div>

        <VehicleSelector onVehicleChange={setSelectedVehicle} initialVehicle={initialVehicle} />

        {selectedVehicle && (
          <div className="mt-4 flex flex-col gap-4">
            <Button
              variant="primary"
              size="lg"
              isLoading={fitmentLoading}
              disabled={fitmentLoading}
              onClick={handleCheckFitment}
              className="w-full sm:w-auto"
            >
              <Car size={18} className="mr-2" />
              Check Compatibility
            </Button>

            {fitmentResult && (
              <GlassCard
                className={cn(
                  'overflow-hidden transition-all duration-300',
                  fitmentResult.compatible === true
                    ? 'border-success/30 bg-success/[0.04]'
                    : fitmentResult.compatible === false
                      ? 'border-[color-mix(in_srgb,var(--danger)_35%,transparent)] bg-[color-mix(in_srgb,var(--danger)_14%,transparent)]'
                      : 'border-border-subtle bg-bg-card',
                )}
              >
                <div className="flex items-start gap-4 p-5">
                  <div className={cn(
                    'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
                    fitmentResult.compatible === true
                      ? 'bg-icon-highlight/15 text-icon-highlight'
                      : fitmentResult.compatible === false
                        ? 'bg-[color-mix(in_srgb,var(--danger)_14%,transparent)] text-danger'
                        : 'bg-surface-soft text-text-muted',
                  )}>
                    {fitmentResult.compatible === true
                      ? <CheckCircle2 size={22} />
                      : fitmentResult.compatible === false
                        ? <XCircle size={22} />
                        : <AlertTriangle size={22} />
                    }
                  </div>
                  <div className="min-w-0 flex-1">
                    <h4 className={cn(
                      'text-base font-semibold',
                      fitmentResult.compatible === true
                        ? 'text-success'
                        : fitmentResult.compatible === false
                          ? 'text-danger'
                          : 'text-text-primary',
                    )}>
                      {fitmentResult.compatible === true
                        ? 'Compatible'
                        : fitmentResult.compatible === false
                          ? 'Not Compatible'
                          : 'Check unavailable'}
                    </h4>
                    {fitmentResult.compatible === true ? (
                      <p className="mt-1 text-sm text-text-muted">
                        This part is verified to fit your{' '}
                        <span className="font-medium text-text-primary">
                          {selectedVehicle.makeLabel} {selectedVehicle.modelLabel}
                        </span>.
                      </p>
                    ) : (
                      <div className="mt-2 space-y-1.5">
                        {fitmentResult.nonFittingParts.map((msg, i) => (
                          <p key={i} className="flex items-start gap-2 text-sm text-text-muted">
                            {fitmentResult.compatible === false && (
                              <AlertTriangle size={14} className="mt-0.5 shrink-0 text-danger" />
                            )}
                            {msg}
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </GlassCard>
            )}
          </div>
        )}
      </section>

      {/* ── Product Details ────────────────────────────────── */}
      <GlassCard className="p-6">
        <h2 className="mb-5 text-lg font-semibold text-text-primary">Product Details</h2>
        <dl className="divide-y divide-border-subtle">
          {product.brand && (
            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="text-sm text-text-muted">Brand</dt>
              <dd className="text-right text-sm font-medium text-text-primary">{product.brand}</dd>
            </div>
          )}
          {product.vendor && (
            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="text-sm text-text-muted">Sold by</dt>
              <dd className="text-right text-sm font-medium text-text-primary">{product.vendor}</dd>
            </div>
          )}
          {product.category && (
            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="text-sm text-text-muted">Category</dt>
              <dd className="text-right text-sm font-medium text-text-primary">{product.category}</dd>
            </div>
          )}
          {product.availability !== undefined && (
            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="text-sm text-text-muted">Availability</dt>
              <dd className="text-right text-sm font-medium text-text-primary">
                {product.availability ? 'In Stock' : 'Out of Stock'}
              </dd>
            </div>
          )}
          {hasRating && (
            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="text-sm text-text-muted">Rating</dt>
              <dd className="text-right text-sm font-medium text-text-primary">
                {Number(product.rating).toFixed(1)} / 5
              </dd>
            </div>
          )}
          {product.createdAt && (
            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="text-sm text-text-muted">Listed</dt>
              <dd className="text-right text-sm font-medium text-text-primary">{formatDate(product.createdAt)}</dd>
            </div>
          )}
        </dl>
      </GlassCard>

      {/* ── Related Products ──────────────────────────────── */}
      {relatedProducts.length > 0 && (
        <section>
          <h2 className="mb-4 text-lg font-semibold text-text-primary">Related Products</h2>
          <div className="flex gap-4 overflow-x-auto pb-4">
            {relatedProducts.map((rp) => (
              <div key={rp.id} className="w-48 shrink-0">
                <ProductCard product={rp} />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ── Mobile sticky add-to-cart ─────────────────────── */}
      <div className="fixed inset-x-0 bottom-[calc(64px+env(safe-area-inset-bottom))] z-[60] border-t border-[var(--border)] bg-[var(--surface-card)] px-4 py-3 sm:hidden">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">Total</p>
            <p className="truncate text-lg font-bold text-[var(--foreground)]">{formatCurrency(price)}</p>
          </div>
          <Button
            variant="primary"
            onClick={handleAddToCart}
            disabled={addingToCart || !product.availability}
            className="min-w-[150px]"
          >
            {addingToCart ? (
              <>
                <Check size={16} className="mr-1.5" />
                Added
              </>
            ) : (
              <>
                <ShoppingCart size={16} className="mr-1.5" />
                Add to Cart
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}

/**
 * Exported wrapper: useSearchParams requires a Suspense boundary during
 * static-export prerendering.
 */
export function ProductDetailWithParams(props) {
  return (
    <Suspense fallback={<ProductDetailSkeleton />}>
      <ProductDetailClient {...props} />
    </Suspense>
  );
}
